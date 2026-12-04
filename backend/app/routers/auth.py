from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from google.auth.exceptions import GoogleAuthError
from google.auth.transport import requests as google_requests # make it less ambiguous
from google.oauth2 import id_token
import asyncio
import logging # this is for debugging, maybe get rid later
import time

from app.accounts import delete_user_account
from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.auth import LoginRequest, TokenResponse, UserCreate, UserOut, GoogleLogin, AccountUpdate, PasswordChange, DeleteAccount
from app.security import create_access_token, hash_password, verify_password, DUMMY_HASH

router = APIRouter(prefix="/auth", tags=["auth"])

# this can be changed if we want, right now it's 7 days
REMEMBER_ME_MINUTES = 60 * 24 * 7

logger = logging.getLogger("uvicorn.error")

async def _check_password(user: User, password: str) -> None:
    # 400, not 401: the front end treats a 401 on an authenticated call as "session expired" and logs user out
    if user.hashed_password is None:
        raise HTTPException(status_code=400, detail="This account signs in with Google")
    if not await verify_password(password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

def _verify_google_token(credential: str) -> dict:
    # checks the signature, expiry and issuer, and that the token was issued for our client ID
    return id_token.verify_oauth2_token(credential, google_requests.Request(), settings.google_client_id)

@router.post("/google", response_model=TokenResponse)
async def google_login(data: GoogleLogin, db: AsyncSession = Depends(get_db)):
    if not settings.google_client_id:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured")

    try:
        # the verifier makes blocking network calls (to fetch Google's keys), so run it in a thread
        claims = await asyncio.to_thread(_verify_google_token, data.credential)
    except (ValueError, GoogleAuthError) as exc:
        logger.warning("Google sign-in rejected: %s", exc)  # the reason stays in the server log, never in the response
        raise HTTPException(status_code=401, detail="Invalid Google sign-in")

    if not claims.get("email_verified"):
        raise HTTPException(status_code=400, detail="Your Google email address isn't verified")

    sub = claims["sub"]
    email = claims["email"].lower()

    user = await db.scalar(select(User).where(User.google_sub == sub))
    if user is None:
        # we don't verified emails at signup, so auto-linking to an existing password account could
        # give whoever registered it first a way into the real owner's account so refuse instead
        if await db.scalar(select(User).where(User.email == email)):
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists. Log in with your password"
            )
        user = User(
            email=email,
            google_sub=sub,
            hashed_password=None,
            full_name=claims.get("name") or email.split("@")[0],
        )
        db.add(user)
        try:
            await db.commit()
        except IntegrityError: # two requests raced to create the same user
            await db.rollback()
            user = await db.scalar(select(User).where(User.google_sub == sub))
            if user is None:
                raise HTTPException(status_code=409, detail="Could not create the account. Please try again")
        else:
            await db.refresh(user)

    minutes = REMEMBER_ME_MINUTES if data.remember else None
    return TokenResponse(access_token=create_access_token(user.id, user.token_version, minutes))

@router.post("/register", response_model=UserOut, status_code=201)
async def register(data: UserCreate, db: AsyncSession = Depends(get_db)):
    email = data.email.lower()
    if await db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email address already exists")

    # Argon2 is deliberately slow and CPU heavy so run it off the event loop
    hashed = await hash_password(data.password)
    user = User(
        email=email,
        hashed_password=hashed,
        full_name=data.full_name
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await db.scalar(select(User).where(User.email == data.email.lower()))
    # prevent a timing leak for brute force attacks (email searching)
    hashed = (user.hashed_password if user else None) or DUMMY_HASH
    valid = await verify_password(data.password, hashed)
    if user is None or user.hashed_password is None or not valid:
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    minutes = REMEMBER_ME_MINUTES if data.remember else None
    return TokenResponse(access_token=create_access_token(user.id, user.token_version, minutes))

@router.get("/me", response_model=UserOut)
async def me(current_user: User = Depends(get_current_user)):
    return current_user

@router.patch("/me", response_model=UserOut)
async def update_me(
    data: AccountUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    new_email = data.email.lower()

    if new_email != current_user.email:
        if current_user.google_sub is not None:
            raise HTTPException(status_code=400, detail="Your email comes from your Google account and can't be changed here")
        if not data.current_password:
            raise HTTPException(status_code=400, detail="Enter your current password to change your email")
        await _check_password(current_user, data.current_password)

        taken = await db.scalar(select(User.id).where(User.email == new_email, User.id != current_user.id))
        if taken:
            raise HTTPException(status_code=409, detail="That email address is already in use")
        current_user.email = new_email

    current_user.full_name = data.full_name

    try:
        await db.commit()
    except IntegrityError: # someone took the address between the check and the save
        await db.rollback()
        raise HTTPException(status_code=409, detail="That email address is already in use")
    await db.refresh(current_user)
    return current_user

@router.post("/change-password", response_model=TokenResponse)
async def change_password(
    data: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _check_password(current_user, data.current_password)
    if data.new_password == data.current_password:
        raise HTTPException(status_code=400, detail="The new password must be different from the current one")

    current_user.hashed_password = await hash_password(data.new_password)
    current_user.token_version += 1 # signs out every other device
    await db.commit()

    minutes = REMEMBER_ME_MINUTES if data.remember else None
    return TokenResponse(access_token=create_access_token(current_user.id, current_user.token_version, minutes))

@router.post("/delete-account", status_code=204)
async def delete_account(
    data: DeleteAccount,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.hashed_password is not None:
        # password account
        if not data.password:
            raise HTTPException(status_code=400, detail="Enter your password to delete your account")
        await _check_password(current_user, data.password)
    else:
        # Google-only account: no password, so reconfirm with a fresh Google sign-in
        if not data.credential:
            raise HTTPException(status_code=400, detail="Confirm with Google to delete your account")
        try:
            claims = await asyncio.to_thread(_verify_google_token, data.credential)
        except (ValueError, GoogleAuthError) as exc:
            logger.warning("Google confrimation rejected: %s", exc)
            raise HTTPException(status_code=400, detail="Google confirmation failed. Please try again")
        same_account = claims.get("sub") == current_user.google_sub
        fresh = time.time() - claims.get("iat", 0) < 300 # signed in within the last 5 minutes
        if not (same_account and fresh):
            raise HTTPException(status_code=400, detail="Google confirmation failed. Please try again")

    await delete_user_account(db, current_user.id)
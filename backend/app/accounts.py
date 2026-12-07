import logging
from fastapi import HTTPException
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User

logger = logging.getLogger("uvicorn.error")

async def delete_user_account(db: AsyncSession, user_id: int) -> None:
    """Delete a user: their courses, availability, profile, memberships and messages
    will go with them through ON DELETE CASCADE, so every foreign key to users.id needs it"""
    try:
        await db.execute(delete(User).where(User.id == user_id))
        await db.commit()
    except IntegrityError:
        await db.rollback()
        if "study_groups_course_id_fkey" in str(exc.orig):
            raise HTTPException(
                status_code=409,
                detail="This account still owns a study group. Delete the group or hand it off to a groupmate"
            )
        logger.error("Account deletion blocked by a foreign key: %s", exc.orig)
        raise HTTPException(status_code=500, detail="We couldn't delete the account. Please try again later")
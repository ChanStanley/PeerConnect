from pydantic import BaseModel, EmailStr, Field, ConfigDict

class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128) # can change requirements later if wanted
    full_name: str = Field(min_length=1)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    remember: bool = False

class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    onboarding_completed: bool
    has_password: bool

    model_config = {"from_attributes": True}

class GoogleLogin(BaseModel):
    credential: str # the ID token Google gives the browse3r
    remember: bool = False

class AccountUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    current_password: str | None = None # only needed when the email changes

class DeleteAccount(BaseModel):
    password: str | None = None # for accounts that have a password
    credential: str | None = None # a fresh Google ID token, for Google-only accounts

class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)
    remember: bool = False

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
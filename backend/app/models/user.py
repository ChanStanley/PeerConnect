from sqlalchemy import Column, Integer, String, Boolean
from sqlalchemy.orm import relationship

from app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=True) # None for accounts that only sign-in with Google
    google_sub = Column(String, unique=True, index=True, nullable=True) # Google's stable user ID
    full_name = Column(String, nullable=False)
    onboarding_completed = Column(Boolean, nullable=False, default=False)
    token_version = Column(Integer, nullable=False, default=0, server_default="0") # for password change (sign out when password is changed)
    availability_blocks = relationship("AvailabilityBlock", uselist=True, cascade="all, delete-orphan", passive_deletes=True)

    # so the page knows what type of account it is showing
    @property
    def has_password(self) -> bool:
        return self.hashed_password is not None
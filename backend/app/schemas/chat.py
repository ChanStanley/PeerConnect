from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict

class MessageIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    content: str = Field(min_length=1, max_length=4000)

class MessageOut(BaseModel):
    id: int
    study_group_id: int
    user_id: int
    content: str
    created_at: datetime
    model_config = {"from_attributes": True}

class WSEvent(BaseModel):
    type: Literal["message", "error"]
    data: dict

class TicketResponse(BaseModel):
    ticket: str
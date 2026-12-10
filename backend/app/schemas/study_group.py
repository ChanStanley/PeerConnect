from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.study_group import RequestType, RequestStatus


class StudyGroupIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True) # strip before validating to avoid whitespace group names

    course_id: int
    name: str = Field(default="group", min_length=1, max_length=50)


class GroupRequestIn(BaseModel):
    """One schema for both directions of a request to the group in the URL (POST /study_groups/{id}/requests):
    - join: the current user asks to join the group (user_id must be left out)
    - invite: the owner of the group invites user_id (user_id is required)
    """
    request_type: RequestType
    user_id: int | None = None

    @model_validator(mode="after")
    def check_user_id(self):
        if self.request_type == RequestType.INVITE and self.user_id is None:
            raise ValueError("Pick a user to invite")
        if self.request_type == RequestType.JOIN and self.user_id is not None:
            raise ValueError("Join requests are always for yourself, leave user_id out")
        return self


class GroupRequestResponseIn(BaseModel):
    accept: bool


class GroupRequestOut(BaseModel):
    id: int
    group_id: int
    group_name: str
    course_id: int
    course_name: str | None
    user_id: int # the person joining or being invited
    user_name: str
    request_type: str
    status: str

    @classmethod
    def from_row(cls, req, group, course, user) -> "GroupRequestOut":
        return cls(
            id=req.id,
            group_id=group.id,
            group_name=group.name,
            course_id=course.id,
            course_name=course.name,
            user_id=user.id,
            user_name=user.full_name,
            request_type=req.request_type.value,
            status=req.status.value,
        )


class StudyGroupOut(BaseModel):
    id: int
    name: str
    course_id: int
    open: bool


class UserStudyGroupOut(BaseModel):
    id: int
    name: str
    open: bool
    course_id: int
    course_name: str | None
    is_owner: bool


class GroupRequestStatusOut(BaseModel):
    id: int
    group_id: int
    user_id: int
    request_type: RequestType
    status: RequestStatus


class GroupRequestsOut(BaseModel):
    join: list[GroupRequestOut] # pending join requests (a user asking a group to let them in)
    invite: list[GroupRequestOut] # pending invites (a group asking a user to join)

# for putting a name to chat messages
class GroupMemberOut(BaseModel):
    id: int
    full_name: str
    is_owner: bool
    can_take_over: bool = False # only filled in for the owner

class TransferIn(BaseModel):
    user_id: int
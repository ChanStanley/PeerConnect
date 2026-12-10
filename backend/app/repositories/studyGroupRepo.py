from sqlalchemy import select, exists, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.course import Course
from app.models.user import User
from app.models.study_group import (
    StudyGroup,
    StudyGroupMember,
    StudyGroupRequest,
    RequestType,
    RequestStatus,
)


async def get(db: AsyncSession, group_id: int) -> StudyGroup | None:
    return await db.get(StudyGroup, group_id)


async def owner_id(db: AsyncSession, group: StudyGroup) -> int | None:
    # the owner of a group is the owner of the course it was created from
    return await db.scalar(select(Course.user_id).where(Course.id == group.course_id))


async def is_member(db: AsyncSession, group_id: int, user_id: int) -> bool:
    return await db.scalar(
        select(StudyGroupMember.id).where(
            StudyGroupMember.study_group_id == group_id,
            StudyGroupMember.user_id == user_id,
        )
    ) is not None


async def add_member(db: AsyncSession, group_id: int, user_id: int) -> None:
    if not await is_member(db, group_id, user_id):
        db.add(StudyGroupMember(study_group_id=group_id, user_id=user_id))

async def remove_member(db: AsyncSession, group_id: int, user_id: int) -> None:
    await db.execute(
        delete(StudyGroupMember).where(
            StudyGroupMember.study_group_id == group_id,
            StudyGroupMember.user_id == user_id,
        )
    )

async def get_request(
    db: AsyncSession,
    group_id: int,
    user_id: int,
    request_type: RequestType,
) -> StudyGroupRequest | None:
    # (user_id, group_id, request_type) is unique, so there is at most one row
    return await db.scalar(
        select(StudyGroupRequest).where(
            StudyGroupRequest.group_id == group_id,
            StudyGroupRequest.user_id == user_id,
            StudyGroupRequest.request_type == request_type,
        )
    )


async def list_pending_requests(db: AsyncSession, *conditions):
    """Pending requests matching the extra conditions, as (request, group, course, user) rows."""
    return (await db.execute(
        select(StudyGroupRequest, StudyGroup, Course, User)
            .join(StudyGroup, StudyGroup.id == StudyGroupRequest.group_id)
            .join(Course, Course.id == StudyGroup.course_id)
            .join(User, User.id == StudyGroupRequest.user_id)
            .where(StudyGroupRequest.status == RequestStatus.PENDING, *conditions)
            .order_by(StudyGroupRequest.id)
    )).all()


MAX_TRANSFER_DISTANCE = 0.3 # same strictness as matching


async def successor_course(db: AsyncSession, group: StudyGroup, user_id: int) -> Course | None:
    """a free course of this user that is similar enough to take over as the group's anchor"""
    current = await db.get(Course, group.course_id)
    distance = Course.embedding.cosine_distance(current.embedding)
    return (await db.execute(
        select(Course)
        .where(
            Course.user_id == user_id,
            ~exists().where(StudyGroup.course_id == Course.id),
            distance < MAX_TRANSFER_DISTANCE,
        )
        .order_by(distance)
        .limit(1)
    )).scalars().first()


async def eligible_successors(db: AsyncSession, group: StudyGroup, user_ids: list[int]) -> set[int]:
    """which of these users have a course that could take over the group"""
    current = await db.get(Course, group.course_id)
    distance = Course.embedding.cosine_distance(current.embedding)
    return set((await db.scalars(
        select(Course.user_id)
        .where(
            Course.user_id.in_(user_ids),
            ~exists().where(StudyGroup.course_id == Course.id),
            distance < MAX_TRANSFER_DISTANCE,
        )
        .distinct()
    )).all())
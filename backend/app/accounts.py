import logging
from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.course import Course
from app.models.study_group import StudyGroup, StudyGroupMember
from app.models.user import User

logger = logging.getLogger("uvicorn.error")

async def delete_user_account(db: AsyncSession, user_id: int) -> None:
    """Delete a user: their courses, availability, profile, memberships and messages
    will go with them through ON DELETE CASCADE, so every foreign key to users.id needs it"""
    # a group is anchored to its owner's course, so groups the user owns have to be dealt with first
    owned = (await db.execute(
        select(StudyGroup.id, StudyGroup.name)
        .join(Course, Course.id == StudyGroup.course_id)
        .where(Course.user_id == user_id)
    )).all()

    if owned:
        owned_ids = [g.id for g in owned]
        shared_ids = set((await db.execute(
            select(StudyGroupMember.study_group_id).where(
                StudyGroupMember.study_group_id.in_(owned_ids),
                StudyGroupMember.user_id != user_id,
            )
        )).scalars().all())
        if shared_ids:
            names = ", ".join(g.name for g in owned if g.id in shared_ids)
            raise HTTPException(
                status_code=409,
                detail=f"You still own study groups that have other members: {names}. Delete those groups first or hand it over to another member"
            )
        # groups with nobody else in them: deleting them affects no one
        await db.execute(delete(StudyGroup).where(StudyGroup.id.in_(owned_ids)))

    try:
        await db.execute(delete(User).where(User.id == user_id))
        await db.commit() # the group deletion above and the user deletion succeed or fail together
    except IntegrityError as exc:
        await db.rollback()
        logger.error("Account deletion blocked by a foreign key: %s", exc.orig)
        raise HTTPException(status_code=500, detail="We couldn't delete the account. Please try again later")
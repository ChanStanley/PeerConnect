from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_onboarded_user
from app.models.user import User
from app.models.course import Course
from app.models.availability_block import AvailabilityBlock
from app.models.study_group import (
    StudyGroup,
    StudyGroupMember,
    StudyGroupRequest,
    RequestType,
    RequestStatus,
)
from app.repositories import studyGroupRepo
from app.schemas.study_group import (
    StudyGroupIn,
    StudyGroupOut,
    GroupRequestIn,
    GroupRequestResponseIn,
    GroupRequestOut,
    GroupRequestStatusOut,
    GroupRequestsOut,
    GroupMemberOut,
    TransferIn
)
from app.services.chat.manager import manager

router = APIRouter(prefix="/study_groups")


@router.post("", response_model=StudyGroupOut, status_code=status.HTTP_201_CREATED)
async def create_study_group(
    data: StudyGroupIn,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    print("hi")
    # ownership check so a user can't create a group on someone else's course
    course = await db.get(Course, data.course_id)
    if course is None or course.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Course does not exist")

    existing = await db.scalar(select(StudyGroup.id).where(StudyGroup.course_id == course.id))
    if existing is not None:
        raise HTTPException(status_code=409, detail="This course already has a study group")

    group = StudyGroup(name=data.name.strip(), course_id=course.id)
    db.add(group)
    await db.flush() # get group.id

    db.add(StudyGroupMember(study_group_id=group.id, user_id=current_user.id))

    # the group starts with the creator's availability so it can be matched right away
    user_blocks = (await db.execute(
        select(AvailabilityBlock).where(AvailabilityBlock.user_id == current_user.id)
    )).scalars().all()
    for b in user_blocks:
        db.add(AvailabilityBlock(
            study_group_id=group.id,
            day=b.day,
            preferred=b.preferred,
            possible=b.possible,
        ))

    await db.commit()

    return StudyGroupOut(id=group.id, name=group.name, course_id=group.course_id, open=group.open)


@router.get("/{id}/requests", response_model=GroupRequestsOut)
async def get_study_group_requests(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    # the group's side of things: people asking to join, and invites the group has sent
    group = await studyGroupRepo.get(db, id)
    if group is None or await studyGroupRepo.owner_id(db, group) != current_user.id:
        raise HTTPException(status_code=404, detail="Study group does not exist")

    rows = await studyGroupRepo.list_pending_requests(db, StudyGroupRequest.group_id == group.id)
    requests = [GroupRequestOut.from_row(*row) for row in rows]

    return GroupRequestsOut(
        join=[r for r in requests if r.request_type == RequestType.JOIN.value],
        invite=[r for r in requests if r.request_type == RequestType.INVITE.value],
    )


async def _commit_or_409(db: AsyncSession, detail: str) -> None:
    # unique constraints catch two identical requests/accepts landing at the same time
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail=detail)


@router.post("/{id}/requests", response_model=GroupRequestStatusOut, status_code=status.HTTP_201_CREATED)
async def create_group_request(
    id: int,
    data: GroupRequestIn,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    group = await studyGroupRepo.get(db, id)
    if group is None:
        raise HTTPException(status_code=404, detail="Study group does not exist")

    if data.request_type == RequestType.JOIN:
        # a person asks to join the group
        target_user_id = current_user.id
    else:
        # the group invites a person, and only the owner acts for the group
        # (the owner also answers join requests). Invites don't check group.open:
        # a closed group can still choose to invite someone in
        if await studyGroupRepo.owner_id(db, group) != current_user.id:
            raise HTTPException(status_code=403, detail="Only the group owner can invite people to this group")
        if data.user_id == current_user.id:
            raise HTTPException(status_code=422, detail="You can't invite yourself")
        target = await db.get(User, data.user_id)
        if target is None or not target.onboarding_completed: # I combined both of these cases because you can probe ids otherwise
            raise HTTPException(status_code=404, detail="That user can't be invited")
        target_user_id = target.id

    if await studyGroupRepo.is_member(db, group.id, target_user_id):
        raise HTTPException(status_code=409, detail="User is already a member of this group")

    if data.request_type == RequestType.JOIN and not group.open:
        raise HTTPException(status_code=403, detail="This study group is not accepting new members")

    # there is one row per (user, group, type), so an old answered request gets reopened
    req = await studyGroupRepo.get_request(db, group.id, target_user_id, data.request_type)
    if req is not None:
        if req.status == RequestStatus.PENDING:
            raise HTTPException(status_code=409, detail="There is already a pending request for this group")
        req.status = RequestStatus.PENDING
    else:
        req = StudyGroupRequest(
            group_id=group.id,
            user_id=target_user_id,
            request_type=data.request_type,
            status=RequestStatus.PENDING,
        )
        db.add(req)

    await _commit_or_409(db, "There is already a pending request for this group")

    return GroupRequestStatusOut(
        id=req.id,
        group_id=req.group_id,
        user_id=req.user_id,
        request_type=req.request_type,
        status=req.status,
    )


@router.post("/request/{id}", response_model=GroupRequestStatusOut)
async def respond_group_request(
    id: int,
    data: GroupRequestResponseIn,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    req = await db.get(StudyGroupRequest, id)
    if req is None:
        raise HTTPException(status_code=404, detail="Request does not exist")

    group = await studyGroupRepo.get(db, req.group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Study group does not exist")

    # joins are answered by the group owner, invites by the invited user
    if req.request_type == RequestType.JOIN:
        allowed = await studyGroupRepo.owner_id(db, group) == current_user.id
    else:
        allowed = req.user_id == current_user.id
    if not allowed:
        # 404 so users can't probe other people's requests
        raise HTTPException(status_code=404, detail="Request does not exist")

    if req.status != RequestStatus.PENDING:
        raise HTTPException(status_code=409, detail="This request has already been answered")

    if data.accept:
        if req.request_type == RequestType.JOIN and not group.open:
            raise HTTPException(status_code=403, detail="This study group is not accepting new members")
        req.status = RequestStatus.ACCEPTED
        await studyGroupRepo.add_member(db, group.id, req.user_id)
    else:
        req.status = RequestStatus.DECLINED

    await _commit_or_409(db, "User is already a member of this group")

    return GroupRequestStatusOut(
        id=req.id,
        group_id=req.group_id,
        user_id=req.user_id,
        request_type=req.request_type,
        status=req.status,
    )

@router.post("/{id}/leave", status_code=status.HTTP_204_NO_CONTENT)
async def leave_study_group(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    group = await studyGroupRepo.get(db, id)
    if group is None or not await studyGroupRepo.is_member(db, group.id, current_user.id):
        raise HTTPException(status_code=404, detail="Study group does not exist")
    if await studyGroupRepo.owner_id(db, group) == current_user.id:
        raise HTTPException(
            status_code=409,
            detail="Owners can't leave their own group. Transfer ownership or delete the group first",
        )

    await studyGroupRepo.remove_member(db, group.id, current_user.id)
    await db.commit()
    await manager.disconnect_user(current_user.id, "You left this group", group_id=group.id)

@router.get("/{id}/members", response_model=list[GroupMemberOut])
async def list_members(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    group = await studyGroupRepo.get(db, id)
    if group is None or not await studyGroupRepo.is_member(db, group.id, current_user.id):
        raise HTTPException(status_code=404, detail="Study group does not exist")

    owner = await studyGroupRepo.owner_id(db, group)
    rows = (await db.execute(
        select(User.id, User.full_name)
        .join(StudyGroupMember, StudyGroupMember.user_id == User.id)
        .where(StudyGroupMember.study_group_id == group.id)
        .order_by(StudyGroupMember.id)
    )).all()

    # only the owner needs to know who could take over
    eligible: set[int] = set()
    if current_user.id == owner:
        eligible = await studyGroupRepo.eligible_successors(db, group, [r.id for r in rows if r.id != owner])

    return [GroupMemberOut(id=r.id, full_name=r.full_name, is_owner=r.id == owner, can_take_over=r.id in eligible) for r in rows]

@router.post("/{id}/transfer", response_model=StudyGroupOut)
async def transfer_ownership(
    id: int,
    data: TransferIn,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    group = await studyGroupRepo.get(db, id)
    if group is None or await studyGroupRepo.owner_id(db, group) != current_user.id:
        raise HTTPException(status_code=404, detail="Study group does not exist")
    if data.user_id == current_user.id:
        raise HTTPException(status_code=422, detail="You already own this group")
    if not await studyGroupRepo.is_member(db, group.id, data.user_id):
        raise HTTPException(status_code=409, detail="Ownership can only be passed to a member of the group")

    # we have a linked list situation here since group ownership is derived from course, 
    # so we need to point the group to the new successor
    new_course = await studyGroupRepo.successor_course(db, group, data.user_id)
    if new_course is None:
        raise HTTPException(
            status_code=409,
            detail="That member has no free course that matches this group, so they can't take it over",
        )

    group.course_id = new_course.id # the group's owner is whoever owns its course
    await _commit_or_409(db, "The group changed while you were transferring it. Please try again")
    return StudyGroupOut(id=group.id, name=group.name, course_id=group.course_id, open=group.open)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_study_group(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db),
):
    group = await studyGroupRepo.get(db, id)
    if group is None or await studyGroupRepo.owner_id(db, group) != current_user.id:
        raise HTTPException(status_code=404, detail="Study group does not exist")

    group_id = group.id
    # plain SQL delete lets the database cascade to members, requests, messages, sessions and the
    # groups availability. deleting through the ORM would try to NULL the availability rows first
    await db.execute(delete(StudyGroup).where(StudyGroup.id == group_id))
    await db.commit()
    await manager.close_group(group_id) # members with chat open get disconnected
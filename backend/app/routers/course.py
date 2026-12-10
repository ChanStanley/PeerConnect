from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy import select, exists
from sqlalchemy.orm import joinedload, selectinload
from sqlalchemy.ext.asyncio import AsyncSession


from app.database import get_db
from app.dependencies import get_current_user, get_onboarded_user
from app.repositories.courseRepo import CourseRepository
from app.schemas.course import CourseIn, CourseGroupMatchOut, CourseUserMatchOut
from app.models.course import Course
from app.models.availability_block import AvailabilityBlock
from app.models.user import User
from app.models.study_group import StudyGroup, StudyGroupMember
 
router = APIRouter(prefix="/courses")
 
# IMPORTANT: when implementing these two, make sure current_user is Depends(get_onboarded_user)
# make sure you also have the ownership check too (course.user_id has to be current_user.id) 
# so someone else can't grab or modify someone else's courses
@router.get("/{id}")
async def get_course(id: int):
    pass
 
 
@router.put("/{id}")
async def update_course(id: int):
    pass

# delete one of the current users courses
@router.delete("/{id}")
async def delete_course(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db)
):
    # get the course and make sure it belongs to the user
    course = await db.get(Course, id)
    if course is None or course.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Course does not exist")

    # a course with a study group can't be removed, because the group points at it
    study_group = (await db.execute(
        select(StudyGroup).where(StudyGroup.course_id == course.id)
    )).scalars().first()
    if study_group is not None:
        raise HTTPException(status_code=409, detail="Leave or delete this course's study group first")

    await db.delete(course)
    await db.commit()
    return {"id": id}
 
 
@router.get("/{id}/match-users/secondary", response_model=list[CourseUserMatchOut])
async def match_users(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db)
):
    courseRepo = CourseRepository(db)

    # get course
    course = await db.get(Course, id)
    # added ownership check
    if course is None or course.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Course does not exist")
    # checks if study group exists for course
    study_group = (await db.execute(select(StudyGroup).where(StudyGroup.course_id == course.id))).scalars().first()
    # if study_group is None:
    #     raise HTTPException(status_code=404, detail="Course does not exist")

    # find similar courses, eager load user.availability_blocks
    query = (
        select(Course, User)
        .options(selectinload(User.availability_blocks))
        .join(User, User.id == Course.user_id)
        .where(Course.user_id != current_user.id)
        .where(Course.searching == True)
        .where(Course.embedding.cosine_distance(course.embedding) < 0.3)
    )

    # only filter out group members when a group exists
    if study_group is not None:
        query = query.where(~exists().where(
            StudyGroupMember.study_group_id == study_group.id,
            StudyGroupMember.user_id == User.id
        ))

    courses = (await db.execute(
        query.order_by(Course.embedding.cosine_distance(course.embedding)).limit(50)
    )).all()
    # find similar courses, have it eager load course.user and user.availability_blocks
    # courses = (await db.execute(select(Course, User)
    #     .options(selectinload(User.availability_blocks))
    #     .join(User, User.id == Course.user_id)
    #     .where(Course.user_id != current_user.id)
    #     .where(Course.searching == True)
    #     .where(~exists().where(
    #             StudyGroupMember.study_group_id == study_group.id,
    #             StudyGroupMember.user_id == User.id
    #     ))
    #     .where(Course.embedding.cosine_distance(course.embedding) < 0.1)
    #     .order_by(Course.embedding.cosine_distance(course.embedding))
    #     .limit(50)
    # )).all()

    # get when user is available
    block_hash = await courseRepo.get_availability(current_user.id)

    # create CourseUserMatchOut for each matching course found
    response = []
    for course, user in courses:
        isPreferred = False
        isPossible = False

        # check if there is overlapping times in preferred or possible
        for other in user.availability_blocks:
             if (block_hash.get(other.day)):
                if ((block_hash[other.day].preferred & other.preferred) > 0):
                    isPreferred = True
                if ((block_hash[other.day].possible & other.possible) > 0):
                    isPossible = True

        response.append(CourseUserMatchOut(
            name=course.name,
            description=course.description,
            username=user.full_name,
            user_id=course.user_id,
            preferred_match=isPreferred,
            possible_match=isPossible
        ))

    return response


@router.get("/{id}/match-users", response_model=list[CourseUserMatchOut])
async def match_users(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db)
):
    courseRepo = CourseRepository(db)

    # get course
    course = await db.get(Course, id)
    # added ownership check
    if course is None or course.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Course does not exist")
    # checks if study group exists for course
    study_group = (await db.execute(select(StudyGroup).where(StudyGroup.course_id == course.id))).scalar_one_or_none()
    if study_group is None:
        raise HTTPException(status_code=404, detail="Course does not exist")

    # find similar courses, have it eager load course.user and user.availability_blocks
    courses = (await db.execute(select(Course, User)
        .options(selectinload(User.availability_blocks))
        .join(User, User.id == Course.user_id)
        .where(Course.user_id != current_user.id)
        .where(Course.searching == True)
        .where(~exists().where(
                StudyGroupMember.study_group_id == study_group.id,
                StudyGroupMember.user_id == User.id
        ))
        .where(Course.embedding.cosine_distance(course.embedding) < 0.3)
        .order_by(Course.embedding.cosine_distance(course.embedding))
        .limit(50)
    )).all()

    # get when user is available
    block_hash = await courseRepo.get_availability(current_user.id)

    # create CourseUserMatchOut for each matching course found
    response = []
    for course, user in courses:
        isPreferred = False
        isPossible = False

        # check if there is overlapping times in preferred or possible
        for other in user.availability_blocks:
             if (block_hash.get(other.day)):
                if ((block_hash[other.day].preferred & other.preferred) > 0):
                    isPreferred = True
                if ((block_hash[other.day].possible & other.possible) > 0):
                    isPossible = True

        response.append(CourseUserMatchOut(
            name=course.name,
            description=course.description,
            username=user.full_name,
            user_id=course.user_id,
            preferred_match=isPreferred,
            possible_match=isPossible
        ))

    return response
 
@router.get("/{id}/match-groups", response_model=list[CourseGroupMatchOut])
async def match_groups(
    id: int,
    current_user: User = Depends(get_onboarded_user),
    db: AsyncSession = Depends(get_db)
):
    courseRepo = CourseRepository(db)
    
    course = await db.get(Course, id)
    # added ownership check
    if course is None or course.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Course does not exist")
    
    result = (await db.execute(
        select(Course, StudyGroup)
            .join(StudyGroup, StudyGroup.course_id == Course.id)
            .options(selectinload(StudyGroup.availability_blocks))
            .where(Course.user_id != current_user.id)
            .where(StudyGroup.open == True)
            .where(~exists().where(
                StudyGroupMember.study_group_id == StudyGroup.id,
                StudyGroupMember.user_id == current_user.id
            ))
            .where(Course.embedding.cosine_distance(course.embedding) < 0.3)
            .order_by(Course.embedding.cosine_distance(course.embedding))
            .limit(50)
    )).all()

    # get when user is available
    block_hash = await courseRepo.get_availability(current_user.id)

    response = []
    for course, study_group in result:
        isPreferred = False
        isPossible = False

        # check if there is overlapping times in preferred or possible
        for other in study_group.availability_blocks:
            if (block_hash.get(other.day)):
                if ((block_hash[other.day].preferred & other.preferred) > 0):
                    isPreferred = True
                if ((block_hash[other.day].possible & other.possible) > 0):
                    isPossible = True

        response.append(CourseGroupMatchOut(
            name=course.name,
            description=course.description,
            group_name=study_group.name,
            group_id=study_group.id,
            preferred_match=isPreferred,
            possible_match=isPossible
        ))

    return response
 
 
@router.post("", status_code=status.HTTP_201_CREATED)
async def create_course(
    course: CourseIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    courseRepo = CourseRepository(db)
    await courseRepo.create(course, current_user.id)
    await db.commit()

    return {"message": "Post created"}
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Project, User
from app.schemas import (
    ProjectDetail,
    ProjectSave,
    ProjectSummary,
)


router = APIRouter(
    prefix="/projects",
    tags=["projects"],
)


def is_admin(user: User) -> bool:
    return user.role == "admin"


# Turns a Project row into the JSON shape the browser receives.
def project_detail(project: Project) -> ProjectDetail:
    return ProjectDetail(
        id=project.id,
        owner_id=project.owner_id,
        owner_email=project.owner.email,
        title=project.title,
        bpm=project.bpm,
        updated_at=project.updated_at,
        data=project.data,
    )


@router.get(
    "",
    response_model=list[ProjectSummary],
)
def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Pair every project with its owner's email so admins can tell them apart.
    rows = db.query(Project, User.email).join(
        User, Project.owner_id == User.id
    )

    # Admins see every project; everyone else only sees their own.
    if not is_admin(current_user):
        rows = rows.filter(Project.owner_id == current_user.id)

    rows = rows.order_by(Project.updated_at.desc()).all()

    return [
        ProjectSummary(
            id=project.id,
            owner_id=project.owner_id,
            owner_email=email,
            title=project.title,
            bpm=project.bpm,
            updated_at=project.updated_at,
        )
        for project, email in rows
    ]


@router.get(
    "/{project_id}",
    response_model=ProjectDetail,
)
def get_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)

    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    # The real access check lives here on the server, not in the browser.
    if project.owner_id != current_user.id and not is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this project",
        )

    return project_detail(project)


@router.post(
    "",
    response_model=ProjectDetail,
    status_code=status.HTTP_201_CREATED,
)
def create_project(
    body: ProjectSave,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # The owner is the logged-in user, never something the browser sends.
    new_project = Project(
        owner_id=current_user.id,
        title=body.title,
        bpm=body.bpm,
        data=body.data,
    )

    db.add(new_project)
    db.commit()
    db.refresh(new_project)

    return project_detail(new_project)


@router.put(
    "/{project_id}",
    response_model=ProjectDetail,
)
def update_project(
    project_id: int,
    body: ProjectSave,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)

    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    # Only the owner can overwrite a project. Admins can view, not edit.
    if project.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the owner can save changes to this project",
        )

    project.title = body.title
    project.bpm = body.bpm
    # Assign a whole new dict so SQLAlchemy notices the JSON changed.
    project.data = body.data

    db.commit()
    db.refresh(project)

    return project_detail(project)
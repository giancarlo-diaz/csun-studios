from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Project, User
from app.schemas import ProjectCreate, ProjectResponse


router = APIRouter(
    prefix="/projects",
    tags=["projects"],
)


@router.get("", response_model=list[ProjectResponse])
def list_projects(db: Session = Depends(get_db)):
    return db.query(Project).all()


@router.post(
    "",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_project(
    project: ProjectCreate,
    db: Session = Depends(get_db),
):
    owner = db.get(User, project.owner_id)

    if owner is None:
        raise HTTPException(
            status_code=404,
            detail="Owner not found",
        )

    new_project = Project(
        owner_id=project.owner_id,
        title=project.title,
        bpm=project.bpm,
        time_signature=project.time_signature,
    )

    db.add(new_project)
    db.commit()
    db.refresh(new_project)

    return new_project
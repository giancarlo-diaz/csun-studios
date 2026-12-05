from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ProjectCreate(BaseModel):
    owner_id: int = Field(gt=0)
    title: str = Field(min_length=1, max_length=255)
    bpm: int = Field(default=120, ge=40, le=240)
    time_signature: str = Field(default="4/4", max_length=10)


class ProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    owner_id: int
    title: str
    bpm: int
    time_signature: str


# What the browser sends when it saves. There is no owner_id on purpose:
# the owner always comes from the login token.
class ProjectSave(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    bpm: int = Field(default=120, ge=40, le=240)
    data: dict


# One row in the saved-projects list. No studio data, so the list stays small.
class ProjectSummary(BaseModel):
    id: int
    owner_id: int
    owner_email: str
    title: str
    bpm: int
    updated_at: datetime


# A single opened project, including the saved studio JSON.
class ProjectDetail(ProjectSummary):
    data: dict | None


class UserCreate(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    role: str


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
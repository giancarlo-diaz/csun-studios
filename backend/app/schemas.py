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

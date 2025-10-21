from pydantic import BaseModel


class IsMigratedResponse(BaseModel):
    is_migrated: bool


class Asset(BaseModel):
    id: str
    name: str

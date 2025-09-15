import logging

from fastapi import APIRouter
from pydantic import BaseModel

from ..settings import get_settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])

settings = get_settings()


class BetaTokenRequest(BaseModel):
    token: str


@router.post("/validate-token")
async def validate_beta_token(request: BetaTokenRequest):
    """Validate a beta access token."""

    if not settings.BETA_ACCESS_TOKEN:
        return {"valid": True}

    is_valid = request.token == settings.BETA_ACCESS_TOKEN
    if not is_valid:
        logger.warning("Invalid beta access token validation attempt.")

    return {"valid": is_valid}

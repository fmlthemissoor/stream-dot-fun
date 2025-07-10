from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..db.session import get_session
from ..services.donation_link import DonationLinkService
from ..settings import get_settings

router = APIRouter(prefix="/donation-links", tags=["Donation Links"])
settings = get_settings()


class DonationLinkCreate(BaseModel):
    link_name: str = Field(..., max_length=50)
    streamer_wallet: str = Field(..., max_length=44)
    streamer_token_mint: str = Field(..., max_length=44)
    streamer_token_name: str = Field(..., max_length=50)


class DonationLinkUpdate(BaseModel):
    new_link_name: str = Field(..., max_length=50)
    streamer_wallet: str = Field(..., max_length=44)


@router.post("/", response_model=DonationLinkCreate)
def create_donation_link(*, session: Session = Depends(get_session), link_in: DonationLinkCreate):
    """Create a new donation link."""
    # Beta access check
    if settings.ALLOWED_BETA_TOKEN_ADDRESSES:
        if link_in.streamer_token_mint not in settings.ALLOWED_BETA_TOKEN_ADDRESSES:
            raise HTTPException(
                status_code=403,
                detail="Your token is not yet enabled for creating custom donation links during our beta.",
            )

    service = DonationLinkService(session)

    link = service.create_donation_link(
        link_name=link_in.link_name,
        streamer_wallet=link_in.streamer_wallet,
        streamer_token_mint=link_in.streamer_token_mint,
        streamer_token_name=link_in.streamer_token_name,
    )
    if not link:
        raise HTTPException(
            status_code=409,
            detail="A donation link with this link name already exists.",
        )

    return link


@router.patch("/{token_mint}", response_model=DonationLinkCreate)
def update_donation_link_name(
    *, session: Session = Depends(get_session), token_mint: str, update_data: DonationLinkUpdate
):
    """Update the link_name for a specific donation link."""
    # Beta access check
    if settings.ALLOWED_BETA_TOKEN_ADDRESSES:
        if token_mint not in settings.ALLOWED_BETA_TOKEN_ADDRESSES:
            raise HTTPException(
                status_code=403,
                detail="Your token is not yet enabled for updating custom donation links during our beta.",
            )

    service = DonationLinkService(session)

    result = service.update_link_name(
        token_mint=token_mint,
        new_link_name=update_data.new_link_name,
        current_streamer_wallet=update_data.streamer_wallet,
    )

    if isinstance(result, str):
        if result == "not_found":
            raise HTTPException(status_code=404, detail="Donation link not found.")
        if result == "auth_error":
            raise HTTPException(status_code=403, detail="Not authorized to update this link.")
        if result == "name_taken":
            raise HTTPException(status_code=409, detail="The new link name is already taken.")

    return result


@router.get("/{link_name}", response_model=DonationLinkCreate)
def get_donation_link_by_link_name(*, session: Session = Depends(get_session), link_name: str):
    """Get a donation link by its unique link name."""
    service = DonationLinkService(session)
    link = service.get_by_link_name(link_name)
    if not link:
        raise HTTPException(status_code=404, detail="Donation link not found.")
    return link


@router.get("/by-mint/{token_mint}", response_model=DonationLinkCreate)
def get_donation_link_by_token_mint(*, session: Session = Depends(get_session), token_mint: str):
    """Get a donation link by its unique token mint."""
    service = DonationLinkService(session)
    link = service.get_by_token_mint(token_mint)
    if not link:
        raise HTTPException(status_code=404, detail="Donation link not found for this token mint.")
    return link


@router.get("/by-wallet/{streamer_wallet}", response_model=list[DonationLinkCreate])
def get_donation_links_by_wallet(*, session: Session = Depends(get_session), streamer_wallet: str):
    """Get all donation links for a given streamer wallet."""
    service = DonationLinkService(session)
    links = service.get_by_streamer_wallet(streamer_wallet)
    return links


@router.get("/check-link/{link_name}")
def check_link_name_availability(*, session: Session = Depends(get_session), link_name: str):
    """Check if a donation link link name is already taken."""
    service = DonationLinkService(session)
    exists = service.repo.link_name_exists(link_name)
    return {"exists": exists}

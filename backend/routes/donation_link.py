import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from ..db.session import get_async_session
from ..dependencies import check_whitelisted_donation_link_token
from ..schemas.donation_link import DonationLinkCreate, DonationLinkUpdate
from ..services.token_info import TokenInfoService
from ..settings import get_settings

settings = get_settings()

router = APIRouter(prefix="/donation-links", tags=["Donation Links"])

logger = logging.getLogger(__name__)


@router.post("/", response_model=DonationLinkCreate, dependencies=[Depends(check_whitelisted_donation_link_token)])
async def create_donation_link(*, session: Session = Depends(get_async_session), link_in: DonationLinkCreate):
    """Create a new donation link."""

    service = TokenInfoService(session)

    return await service.create_token_info(
        link_name=link_in.link_name,
        streamer_wallet=link_in.streamer_wallet,
        streamer_token_mint=link_in.streamer_token_mint,
        streamer_token_name=link_in.streamer_token_name,
    )


@router.patch("/{token_mint}", response_model=DonationLinkCreate)
async def update_donation_link_name(
    *, session: Session = Depends(get_async_session), token_mint: str, update_data: DonationLinkUpdate
):
    """Update the link_name for a specific donation link."""

    service = TokenInfoService(session)

    return await service.update_link_name(
        token_mint=token_mint,
        new_link_name=update_data.new_link_name,
        current_streamer_wallet=update_data.streamer_wallet,
    )


@router.get("/{link_name}", response_model=DonationLinkCreate)
async def get_donation_link_by_link_name(*, session: Session = Depends(get_async_session), link_name: str):
    """Get a donation link by its unique link name."""
    service = TokenInfoService(session)
    link = await service.get_by_link_name(link_name)
    if not link:
        raise HTTPException(status_code=404, detail="Donation link not found.")
    return link


@router.get("/by-mint/{token_mint}", response_model=DonationLinkCreate)
async def get_donation_link_by_token_mint(*, session: Session = Depends(get_async_session), token_mint: str):
    """Get a donation link by its unique token mint."""
    service = TokenInfoService(session)
    link = await service.get_by_token_mint(token_mint)
    if not link:
        raise HTTPException(status_code=404, detail="Donation link not found for this token mint.")
    return link


@router.get("/by-wallet/{streamer_wallet}", response_model=list[DonationLinkCreate])
async def get_donation_links_by_wallet(*, session: Session = Depends(get_async_session), streamer_wallet: str):
    """Get all donation links for a given streamer wallet."""
    service = TokenInfoService(session)
    links = await service.get_by_streamer_wallet(streamer_wallet)
    return links


@router.get("/check-link/{link_name}")
async def check_link_name_availability(*, session: Session = Depends(get_async_session), link_name: str):
    """Check if a donation link link name is already taken."""
    service = TokenInfoService(session)
    exists = await service.repo.link_name_exists(link_name)
    return {"exists": exists}

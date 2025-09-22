import logging

from fastapi import APIRouter, Depends
from httpx import AsyncClient

from ..dependencies import get_http_client
from ..schemas.donation_link import DonationLinkCreate, DonationLinkUpdate
from ..services.token_info import TokenInfoService, get_token_info_service
from ..settings import get_settings

settings = get_settings()

router = APIRouter(prefix="/donation-links", tags=["Donation Links"])

logger = logging.getLogger(__name__)


@router.post("/", response_model=DonationLinkCreate)
async def create_donation_link(
    *,
    link_in: DonationLinkCreate,
    service: TokenInfoService = Depends(get_token_info_service),
    client: AsyncClient = Depends(get_http_client),
):
    """Create a new donation link."""

    return await service.create_token_info(
        link_name=link_in.link_name,
        streamer_wallet=link_in.streamer_wallet,
        streamer_token_mint=link_in.streamer_token_mint,
        streamer_token_name=link_in.streamer_token_name,
        client=client,
        min_donation_amount=link_in.min_donation_amount,
    )


@router.patch("/{token_mint}", response_model=DonationLinkCreate)
async def update_donation_link(
    *, token_mint: str, update_data: DonationLinkUpdate, service: TokenInfoService = Depends(get_token_info_service)
):
    """Update settings for a specific donation link."""

    return await service.update_donation_link_settings(
        token_mint=token_mint,
        new_link_name=update_data.new_link_name,
        min_donation_amount=update_data.min_donation_amount,
        current_streamer_wallet=update_data.streamer_wallet,
    )


@router.get("/{link_name}", response_model=DonationLinkCreate)
async def get_donation_link_by_link_name(
    *, link_name: str, service: TokenInfoService = Depends(get_token_info_service)
):
    """Get a donation link by its unique link name."""

    return await service.get_by_link_name(link_name)


@router.get("/by-mint/{token_mint}", response_model=DonationLinkCreate)
async def get_donation_link_by_token_mint(
    *, token_mint: str, service: TokenInfoService = Depends(get_token_info_service)
):
    """Get a donation link by its unique token mint."""

    return await service.get_by_token_mint(token_mint)


@router.get("/by-wallet/{streamer_wallet}", response_model=list[DonationLinkCreate])
async def get_donation_links_by_wallet(
    *, streamer_wallet: str, service: TokenInfoService = Depends(get_token_info_service)
):
    """Get all donation links for a given streamer wallet."""

    return await service.get_by_streamer_wallet(streamer_wallet)


@router.get("/check-link/{link_name}")
async def check_link_name_availability(*, link_name: str, service: TokenInfoService = Depends(get_token_info_service)):
    """Check if a donation link link name is already taken."""

    return {"exists": await service.link_name_exists(link_name)}

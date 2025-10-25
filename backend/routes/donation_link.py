import logging

from fastapi import APIRouter, Depends, HTTPException, status
from httpx import AsyncClient

from ..dependencies import get_current_user, get_http_client
from ..models.user import User
from ..schemas.donation_link import DonationLinkCreate, DonationLinkUpdate
from ..services.token_info import TokenInfoService, get_token_info_service
from ..settings import get_settings

settings = get_settings()

router = APIRouter(prefix="/donation-links", tags=["Donation Links"])

logger = logging.getLogger(__name__)


@router.post("/", response_model=DonationLinkCreate, status_code=status.HTTP_201_CREATED)
async def create_donation_link(
    *,
    link_in: DonationLinkCreate,
    current_user: User = Depends(get_current_user),
    service: TokenInfoService = Depends(get_token_info_service),
    client: AsyncClient = Depends(get_http_client),
):
    """
    Create a new donation link.

    Requires authentication. The donation link needs to be associated with the current user's wallet.
    """
    # Ensure the donation link is created for the authenticated user
    if link_in.streamer_wallet != current_user.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only create donation links for your own tokens",
        )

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
    *,
    token_mint: str,
    update_data: DonationLinkUpdate,
    current_user: User = Depends(get_current_user),
    service: TokenInfoService = Depends(get_token_info_service),
):
    """
    Update settings for a specific donation link.

    Requires authentication. Users can only update their own donation links.
    """
    # Get the existing donation link to verify ownership
    existing_link = await service.get_by_token_mint(token_mint)

    if existing_link.streamer_wallet != current_user.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update donation links for your own tokens",
        )

    return await service.update_donation_link_settings(
        token_mint=token_mint,
        new_link_name=update_data.new_link_name,
        min_donation_amount=update_data.min_donation_amount,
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
    *,
    streamer_wallet: str,
    current_user: User = Depends(get_current_user),
    service: TokenInfoService = Depends(get_token_info_service),
):
    """
    Get all donation links for a given streamer wallet.

    Requires authentication. Users can only access their own donation links.
    """
    # Ensure user can only access their own donation links
    if streamer_wallet != current_user.wallet_address:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only access your own donation links",
        )

    return await service.get_by_streamer_wallet(current_user.wallet_address)


@router.get("/check-link/{link_name}")
async def check_link_name_availability(*, link_name: str, service: TokenInfoService = Depends(get_token_info_service)):
    """Check if a donation link link name is already taken."""

    return {"exists": await service.link_name_exists(link_name)}

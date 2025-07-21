import json
import logging

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status

from ..constants.numeric import LAMPORTS_PER_SOL
from ..dependencies import _check_whitelisted_token, check_whitelisted_donation_token
from ..schemas.donation import DonationRequest, DonationSignatureRequest
from ..services.donation import DonationService, get_donation_service
from ..services.donation_widget_connection_manager import DonationWidgetConnectionManager
from ..services.token_info import TokenInfoService, get_token_info_service
from ..settings import get_settings

router = APIRouter(prefix="/donations", tags=["Donations"])

settings = get_settings()

logger = logging.getLogger(__name__)

donation_manager = DonationWidgetConnectionManager()


@router.websocket("/{room_id}")
async def donation_websocket_endpoint(websocket: WebSocket, room_id: str):
    # For WebSockets, dependency injection cannot gracefully terminate the connection
    # by raising an HTTPException. The check is kept here using a helper.
    try:
        _check_whitelisted_token(room_id)
    except HTTPException as e:
        logger.warning(f"Donation widget connection attempt for non-whitelisted token: {room_id}")
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason=e.detail)
        return

    await donation_manager.connect(websocket, room_id)
    try:
        while True:
            await websocket.receive_text()  # Keep connection alive
    except WebSocketDisconnect:
        donation_manager.disconnect(websocket, room_id)


@router.post("/{room_id}", dependencies=[Depends(check_whitelisted_donation_token)])
async def create_donation(
    room_id: str,
    donation: DonationRequest,
    service: DonationService = Depends(get_donation_service),
    token_info_service: TokenInfoService = Depends(get_token_info_service),
):
    logger.info(f"Received donation for room {room_id}: {json.dumps(donation.model_dump(), indent=2)}")

    token_info = await token_info_service.get_by_token_mint(donation.streamer_token_mint)
    min_lamports = token_info.min_donation_amount * LAMPORTS_PER_SOL
    if donation.amount_lamports < min_lamports:
        raise HTTPException(
            status_code=400, detail=f"Donation amount must be at least {token_info.min_donation_amount} SOL."
        )

    # Create donation in database
    created_donation = await service.create_donation(
        donor_pubkey=donation.donor_pubkey,
        streamer_wallet=donation.streamer_wallet,
        streamer_token_mint=donation.streamer_token_mint,
        amount_lamports=donation.amount_lamports,
        message=donation.message,
    )

    # Create transaction for the user to sign
    try:
        transaction_data = await service.create_donation_transaction(created_donation)
    except Exception as e:
        logger.error(f"Failed to create transaction: {e}", exc_info=True)
        # Still return success for donation creation, but without transaction
        raise HTTPException(status_code=500, detail="Failed to create transaction")

    return {"transaction": transaction_data}


@router.post("/{donation_id}/cancel")
async def cancel_donation(donation_id: str, service: DonationService = Depends(get_donation_service)):
    logger.info(f"Cancel donation request: {donation_id}")
    await service.cancel_donation(donation_id)

    return {"status": "success", "message": "Donation cancelled"}


@router.patch("/{donation_id}/signature")
async def update_donation_signature(
    donation_id: str,
    signature_request: DonationSignatureRequest,
    service: DonationService = Depends(get_donation_service),
):
    """Update a donation with the transaction signature after user signs it."""
    logger.info(f"Updating donation {donation_id} with signature: {signature_request.signature}")

    await service.update_donation_with_signature(donation_id, signature_request.signature)
    logger.info(f"Successfully updated donation {donation_id} with signature")

    return {"status": "success", "donation_id": donation_id}

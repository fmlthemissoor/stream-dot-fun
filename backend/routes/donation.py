import json
import logging

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlmodel.ext.asyncio.session import AsyncSession

from ..db.session import get_async_session
from ..dependencies import _check_whitelisted_token, check_whitelisted_donation_token
from ..schemas.donation import DonationRequest, DonationSignatureRequest
from ..services.donation import DonationService
from ..services.donation_widget_connection_manager import DonationWidgetConnectionManager
from ..settings import get_settings

# TODO: clean up these routes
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
        logger.warning(f"Donation attempt for non-whitelisted token: {room_id}")
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason=e.detail)
        return

    await donation_manager.connect(websocket, room_id)
    try:
        while True:
            await websocket.receive_text()  # Keep connection alive
    except WebSocketDisconnect:
        donation_manager.disconnect(websocket, room_id)


@router.post("/{room_id}", dependencies=[Depends(check_whitelisted_donation_token)])
async def create_donation(room_id: str, donation: DonationRequest, db: AsyncSession = Depends(get_async_session)):
    logger.info(f"Received donation for room {room_id}: {json.dumps(donation.model_dump(), indent=2)}")

    # Validate donation amount
    MIN_DONATION_LAMPORTS = 10_000_000  # 0.01 SOL
    if donation.amount_lamports < MIN_DONATION_LAMPORTS:
        raise HTTPException(
            status_code=400,
            detail="Donation amount must be at least 0.01 SOL.",
        )

    # Create donation service
    donation_service = DonationService(db)

    # Create donation in database
    created_donation = await donation_service.create_donation(
        donor_pubkey=donation.donor_pubkey,
        streamer_wallet=donation.streamer_wallet,
        streamer_token_mint=donation.streamer_token_mint,
        amount_lamports=donation.amount_lamports,
        message=donation.message,
    )

    # Create transaction for the user to sign
    try:
        transaction_data = donation_service.create_donation_transaction(created_donation)
    except Exception as e:
        logger.error(f"Failed to create transaction: {e}")
        # Still return success for donation creation, but without transaction
        transaction_data = {"error": "Failed to create transaction"}

    # Return response with transaction
    return {"transaction": transaction_data}


@router.patch("/{donation_id}/signature")
async def update_donation_signature(
    donation_id: str, signature_request: DonationSignatureRequest, db: AsyncSession = Depends(get_async_session)
):
    """Update a donation with the transaction signature after user signs it."""
    logger.info(f"Updating donation {donation_id} with signature: {signature_request.signature}")

    # Create donation service
    donation_service = DonationService(db)

    try:
        # Update donation with signature
        updated_donation = await donation_service.update_donation_signature(donation_id, signature_request.signature)

        if not updated_donation:
            logger.error(f"Donation {donation_id} not found")
            raise HTTPException(status_code=404, detail="Donation not found")

        logger.info(f"Successfully updated donation {donation_id} with signature")
        return {"status": "success", "donation_id": donation_id}

    except Exception as e:
        logger.error(f"Failed to update donation signature: {e}")
        raise HTTPException(status_code=500, detail="Failed to update donation signature")

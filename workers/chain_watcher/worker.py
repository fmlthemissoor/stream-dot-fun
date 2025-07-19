import asyncio
import logging
import re
from datetime import datetime, timezone

from solana.rpc.websocket_api import connect
from solders.pubkey import Pubkey
from solders.rpc.config import RpcTransactionLogsFilterMentions
from sqlalchemy.orm import sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession

from backend.db.session import engine
from backend.models.donation import DonationState
from backend.repositories.donation import DonationRepository
from backend.settings import get_settings

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

settings = get_settings()


class ChainWatcherService:
    def __init__(self, db_session):
        self.dev_wallet = Pubkey.from_string(settings.DEV_WALLET_ADDRESS)
        # Convert HTTP RPC URL to WebSocket URL
        self.ws_url = settings.SOLANA_RPC_URL.replace("http", "ws")
        # Database session and repository
        self.db_session = db_session
        self.donation_repo = DonationRepository(db_session)

    async def watch_transactions(self):
        """Watch for incoming transactions to the dev wallet via WebSocket."""
        logger.info(f"Starting chain watcher for wallet: {settings.DEV_WALLET_ADDRESS}")
        logger.info(f"Connecting to Solana WebSocket at {self.ws_url}")

        async with connect(self.ws_url) as websocket:
            # Subscribe to transaction logs that mention our dev wallet
            await websocket.logs_subscribe(
                RpcTransactionLogsFilterMentions(self.dev_wallet),
                "confirmed",
            )
            logger.info(f"Subscribed to transaction logs mentioning {settings.DEV_WALLET_ADDRESS}")

            async for msg_list in websocket:
                try:
                    for msg in msg_list:
                        try:
                            # Check if this is a log notification
                            if hasattr(msg, "result") and hasattr(msg.result, "value"):
                                log_info = msg.result.value
                                logger.info(f"Transaction detected: {log_info.signature}")

                                # Look for memo in the logs
                                await self._process_transaction_logs(log_info.logs, str(log_info.signature))

                        except AttributeError:
                            logger.debug("Received a non-log message, skipping.")
                            continue
                except Exception as e:
                    logger.error(f"Error processing websocket message: {e}")

    async def _process_transaction_logs(self, logs: list[str], signature: str):
        """Process transaction logs to extract memo data"""
        try:
            for log in logs:
                # Look for memo program logs with the format: Program log: Memo (len XX): "memo_content"
                if "Program log: Memo" in log and "donation:" in log:
                    logger.info(f"Found memo log: {log}")

                    # Extract the memo content from quotes
                    # Format: Program log: Memo (len 45): "donation:678e73cf-7934-4249-a9ef-6ac35522963a"
                    start_quote = log.find('"')
                    end_quote = log.rfind('"')

                    if start_quote != -1 and end_quote != -1 and start_quote < end_quote:
                        memo_content = log[start_quote + 1 : end_quote]
                        logger.info(f"Extracted memo content: {memo_content}")

                        # Extract donation ID
                        donation_id = self._extract_donation_id_from_memo(memo_content)
                        if donation_id:
                            print(f"🎯 Found donation ID: {donation_id}")
                            logger.info(f"Found donation ID: {donation_id}")

                            # Update donation status in database
                            await self._update_donation_status(donation_id, signature)

        except Exception as e:
            logger.error(f"Error processing transaction logs: {e}")

    async def _update_donation_status(self, donation_id: str, signature: str):
        """Update donation status from SIGNED to RECEIVED and verify signature"""
        try:
            # Get the donation from database
            donation = await self.donation_repo.get_by_id(donation_id)
            if not donation:
                logger.warning(f"Donation not found for ID: {donation_id}")
                return

            # Check if donation is in SIGNED state (should be updated with signature first)
            if donation.state == DonationState.SIGNED:
                # Verify the signature matches what we stored
                if donation.sig_in == signature:
                    logger.info(f"Signature verified for donation {donation_id}")

                    # Update donation state to RECEIVED
                    donation.state = DonationState.RECEIVED
                    donation.updated_at = datetime.now(timezone.utc)
                    await self.donation_repo.update(donation)

                    print(f"✅ Updated donation {donation_id} status to RECEIVED with verified signature {signature}")
                    logger.info(
                        f"Updated donation {donation_id} status to RECEIVED with verified signature {signature}"
                    )
                else:
                    logger.warning(
                        f"Signature mismatch for donation {donation_id}. Expected: {donation.sig_in}, Got: {signature}"
                    )

            elif donation.state == DonationState.PENDING:
                # For backward compatibility, handle donations that haven't been updated with signature yet
                logger.info(f"Donation {donation_id} is still pending, updating with signature and setting to RECEIVED")
                donation.state = DonationState.RECEIVED
                donation.sig_in = signature
                donation.updated_at = datetime.now(timezone.utc)
                await self.donation_repo.update(donation)

                print(f"✅ Updated donation {donation_id} status to RECEIVED with signature {signature}")
                logger.info(f"Updated donation {donation_id} status to RECEIVED with signature {signature}")

            else:
                logger.info(
                    f"Donation {donation_id} is not in SIGNED or PENDING state, current state: {donation.state}"
                )

        except Exception as e:
            logger.error(f"Error updating donation status for {donation_id}: {e}")

    def _extract_donation_id_from_memo(self, memo_data: str) -> str | None:
        """Extract donation ID from memo string"""
        try:
            # Look for donation:UUID pattern
            match = re.search(r"donation:([a-f0-9-]{36})", memo_data)
            if match:
                return match.group(1)
            return None

        except Exception as e:
            logger.error(f"Error extracting donation ID from memo: {e}")
            return None


async def main():
    """Main worker loop to run the ChainWatcherService."""
    logger.info("Initializing chain watcher worker...")
    while True:
        try:
            # Use an async generator for the session, which handles creation and teardown
            db_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)()

            watcher = ChainWatcherService(db_session)
            # This will run until the websocket connection is lost, at which point
            # the `async with` block in watch_transactions will exit.
            await watcher.watch_transactions()

        except Exception as e:
            logger.error(f"Unrecoverable error in watcher service: {e}. Restarting in 10 seconds...")
            await asyncio.sleep(10)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Chain watcher worker stopped manually.")

import base64
import logging

from solana.rpc.api import Client
from solders.hash import Hash
from solders.message import MessageV0
from solders.null_signer import NullSigner
from solders.pubkey import Pubkey
from solders.system_program import TransferParams, transfer
from solders.transaction import VersionedTransaction
from spl.memo.instructions import MemoParams, create_memo

from ..settings import get_settings

settings = get_settings()

logger = logging.getLogger(__name__)

MEMO_PROGRAM_ID = Pubkey.from_string("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr")  # canonical memo program id


class SolanaService:
    def __init__(self) -> None:
        self.platform_wallet = settings.DEV_WALLET_ADDRESS
        self.rpc = Client(settings.SOLANA_RPC_URL)

    def create_donation_transaction(self, donor_pubkey: str, amount_lamports: int, memo: str | None = None) -> dict:
        """
        Create a Solana transaction for the user to sign.

        Args:
            donor_pubkey: The donor's public key
            amount_lamports: Amount to transfer in lamports
            memo: Optional memo to include in transaction

        Returns:
            dict: Transaction data and metadata
        """
        try:
            logger.info(f"Creating donation transaction: {amount_lamports} lamports from {donor_pubkey}")

            donor_pk = Pubkey.from_string(donor_pubkey)
            platform_pk = Pubkey.from_string(self.platform_wallet)

            # 1️⃣  build the instructions ------------------------------------
            ix_transfer = transfer(
                TransferParams(
                    from_pubkey=donor_pk,
                    to_pubkey=platform_pk,
                    lamports=amount_lamports,
                )
            )

            instructions = [ix_transfer]
            if memo:
                ix_memo = create_memo(
                    MemoParams(
                        program_id=MEMO_PROGRAM_ID,
                        signer=donor_pk,
                        message=memo.encode("utf-8"),
                    )
                )
                instructions.append(ix_memo)

            # 2️⃣  recent block-hash ----------------------------------------
            blockhash_resp = self.rpc.get_latest_blockhash()
            recent_hash = blockhash_resp.value.blockhash

            # 3️⃣  compile a Version-0 message ------------------------------
            msg = MessageV0.try_compile(
                payer=donor_pk,
                instructions=instructions,
                address_lookup_table_accounts=[],
                recent_blockhash=recent_hash,
            )

            # 4️⃣  create **unsigned** VersionedTransaction -----------------
            tx = VersionedTransaction(msg, [NullSigner(donor_pk)])  # Placeholder for donor signature

            # 5️⃣  bytes → base-64 for the front-end wallet -----------------
            tx_b64 = base64.b64encode(bytes(tx)).decode()

            return {
                "transaction": tx_b64,
                "message": "Transaction created successfully",
                "instructions": [
                    {
                        "type": "transfer",
                        "from": donor_pubkey,
                        "to": self.platform_wallet,
                        "amount_lamports": amount_lamports,
                    }
                ],
                "memo": memo,
                "requires_signature": [donor_pubkey],
            }

        except Exception as exc:
            logger.exception("Failed to create transaction")
            raise RuntimeError(f"Failed to create transaction: {exc}") from exc

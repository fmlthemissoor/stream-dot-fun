import base64
import logging

from solana.rpc.api import Client
from solders.compute_budget import set_compute_unit_limit
from solders.instruction import AccountMeta, Instruction
from solders.message import MessageV0
from solders.null_signer import NullSigner
from solders.pubkey import Pubkey
from solders.system_program import TransferParams, transfer
from solders.transaction import VersionedTransaction
from spl.memo.instructions import MemoParams, create_memo
from spl.token.constants import TOKEN_PROGRAM_ID
from spl.token.instructions import BurnParams, burn, get_associated_token_address

from ..services.jupiter import JupiterService
from ..settings import get_settings

settings = get_settings()

logger = logging.getLogger(__name__)

MEMO_PROGRAM_ID = Pubkey.from_string("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr")  # canonical memo program id


class SolanaService:
    def __init__(self) -> None:
        self.platform_wallet = settings.DEV_WALLET_ADDRESS
        self.rpc = Client(settings.SOLANA_RPC_URL)
        self.jupiter = JupiterService()

    def _convert_jupiter_instruction(self, jupiter_ix: dict) -> Instruction:
        """Converts a Jupiter API instruction into a solders Instruction."""
        program_id = Pubkey.from_string(jupiter_ix["programId"])
        accounts = [
            AccountMeta(Pubkey.from_string(acc["pubkey"]), acc["isSigner"], acc["isWritable"])
            for acc in jupiter_ix["accounts"]
        ]
        data = base64.b64decode(jupiter_ix["data"])
        return Instruction(program_id, data, accounts)

    async def create_donation_transaction(
        self, donor_pubkey: str, streamer_wallet: str, amount_lamports: int, memo: str | None = None
    ) -> dict:
        """
        Creates a single transaction for a donation, splitting the amount and performing a token burn.
        The transaction is to be signed by the donor.
        - 80% to streamer
        - 10% to swap for dev token and burn
        - 10% to platform (for later streamer token burn)

        Args:
            donor_pubkey: The donor's public key (will be the fee payer).
            streamer_wallet: The streamer's public key.
            amount_lamports: The total amount of the donation in lamports.
            memo: Optional memo to include in the transaction.

        Returns:
            A dictionary containing the base64-encoded transaction to be signed.
        """
        try:
            donor_pk = Pubkey.from_string(donor_pubkey)
            streamer_pk = Pubkey.from_string(streamer_wallet)

            # Check for the special streamer wallet
            if streamer_wallet in settings.SPECIAL_STREAMER_WALLETS:
                logger.info(f"Creating a 100% donation transaction for special streamer {streamer_wallet}")
                instructions = [
                    transfer(TransferParams(from_pubkey=donor_pk, to_pubkey=streamer_pk, lamports=amount_lamports))
                ]
                if memo:
                    instructions.append(
                        create_memo(
                            MemoParams(program_id=MEMO_PROGRAM_ID, signer=donor_pk, message=memo.encode("utf-8"))
                        )
                    )

                # Get recent blockhash
                blockhash_resp = self.rpc.get_latest_blockhash()
                recent_hash = blockhash_resp.value.blockhash

                # Compile a Version-0 message
                msg = MessageV0.try_compile(
                    payer=donor_pk,
                    instructions=instructions,
                    address_lookup_table_accounts=[],
                    recent_blockhash=recent_hash,
                )

                # Create unsigned VersionedTransaction for the frontend to sign
                tx = VersionedTransaction(msg, [NullSigner(donor_pk)])

                # Serialize and base64 encode
                tx_b64 = base64.b64encode(bytes(tx)).decode()

                return {
                    "transaction": tx_b64,
                    "message": "Transaction created successfully for special streamer.",
                }

            logger.info(
                f"Creating donation transaction for {donor_pubkey} to {streamer_wallet} for {amount_lamports} lamports"
            )
            platform_pk = Pubkey.from_string(self.platform_wallet)
            dev_token_mint = settings.DEV_TOKEN_MINT

            if not dev_token_mint:
                raise ValueError("DEV_TOKEN_MINT is not configured in settings.")

            # 1. Calculate the split amounts
            streamer_amount = int(amount_lamports * 0.8)
            platform_fee_amount = int(amount_lamports * 0.1)
            dev_token_burn_amount = amount_lamports - streamer_amount - platform_fee_amount  # remaining 10%

            instructions = []

            # 2. Instruction: Transfer 80% to the streamer
            ix_streamer_transfer = transfer(
                TransferParams(from_pubkey=donor_pk, to_pubkey=streamer_pk, lamports=streamer_amount)
            )
            instructions.append(ix_streamer_transfer)

            # 3. Instruction: Transfer 10% to the platform wallet
            ix_platform_transfer = transfer(
                TransferParams(from_pubkey=donor_pk, to_pubkey=platform_pk, lamports=platform_fee_amount)
            )
            instructions.append(ix_platform_transfer)

            # 4. Instructions: Jupiter swap (10% SOL -> Dev Token) + Burn
            if dev_token_burn_amount > 0:
                # Get quote from Jupiter
                quote_response = await self.jupiter.get_sol_to_token_quote(dev_token_mint, dev_token_burn_amount)
                if not quote_response:
                    raise RuntimeError("Failed to get Jupiter quote for dev token burn.")

                expected_output_amount = int(quote_response.get("outAmount", 0))

                # Get swap instructions from Jupiter
                swap_instructions_data = await self.jupiter.get_swap_instructions(
                    quote_response=quote_response,
                    user_public_key=donor_pubkey,
                    destination_token_account=None,  # Jupiter will use/create user's ATA
                )
                if not swap_instructions_data:
                    raise RuntimeError("Failed to get Jupiter swap instructions for dev token burn.")

                # Add all Jupiter instructions (setup, swap, cleanup)
                for ix_data in swap_instructions_data.get("setupInstructions", []):
                    instructions.append(self._convert_jupiter_instruction(ix_data))

                instructions.append(self._convert_jupiter_instruction(swap_instructions_data["swapInstruction"]))

                if swap_instructions_data.get("cleanupInstruction"):
                    instructions.append(self._convert_jupiter_instruction(swap_instructions_data["cleanupInstruction"]))

                # Add burn instruction for the received dev tokens
                dev_token_mint_pk = Pubkey.from_string(dev_token_mint)
                ata_address = get_associated_token_address(donor_pk, dev_token_mint_pk)

                ix_burn = burn(
                    BurnParams(
                        program_id=TOKEN_PROGRAM_ID,
                        account=ata_address,
                        mint=dev_token_mint_pk,
                        owner=donor_pk,  # Donor is the one signing and owning the temp ATA
                        amount=expected_output_amount,
                        signers=[],
                    )
                )
                instructions.append(ix_burn)

            # 5. Instruction: Memo
            if memo:
                ix_memo = create_memo(
                    MemoParams(program_id=MEMO_PROGRAM_ID, signer=donor_pk, message=memo.encode("utf-8"))
                )
                instructions.append(ix_memo)

            # Prepend compute budget instruction
            all_instructions = [set_compute_unit_limit(1_400_000)] + instructions

            # 6. Get recent blockhash
            blockhash_resp = self.rpc.get_latest_blockhash()
            recent_hash = blockhash_resp.value.blockhash

            # 7. Compile a Version-0 message
            msg = MessageV0.try_compile(
                payer=donor_pk,
                instructions=all_instructions,
                address_lookup_table_accounts=[],
                recent_blockhash=recent_hash,
            )

            # 8. Create unsigned VersionedTransaction for the frontend to sign
            tx = VersionedTransaction(msg, [NullSigner(donor_pk)])

            # 9. Serialize and base64 encode
            tx_b64 = base64.b64encode(bytes(tx)).decode()

            return {
                "transaction": tx_b64,
                "message": "Transaction created successfully",
            }

        except Exception as exc:
            logger.exception("Failed to create complex donation transaction")
            raise RuntimeError(f"Failed to create transaction: {exc}") from exc

    async def close(self):
        """Close underlying http client."""
        await self.jupiter.close()

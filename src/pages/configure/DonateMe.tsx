import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Connection, VersionedTransaction } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { sendDonation } from "../../api/donate";

const MIN_SOL_AMOUNT = 0.01;

export const DonateMe = () => {
  const { publicKey, signTransaction } = useWallet();

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const devWallet = searchParams.get("devWallet");
  const tokenName = searchParams.get("tokenName");

  const [donaterAddress, setDonaterAddress] = useState("");
  const [solAmount, setSolAmount] = useState("");
  const [message, setMessage] = useState("");
  const [solAmountError, setSolAmountError] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txSignature, setTxSignature] = useState<string | null>(null);

  const connection = new Connection(import.meta.env.VITE_SOLANA_RPC_URL);

  useEffect(() => {
    setDonaterAddress(publicKey?.toBase58() ?? "");
  }, [publicKey]);

  const validateSolAmount = () => {
    setSolAmountError("");
    const amount = parseFloat(solAmount);
    if (isNaN(amount) || amount < MIN_SOL_AMOUNT) {
      setSolAmountError(`Amount must be a number and at least ${MIN_SOL_AMOUNT} SOL.`);
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!publicKey || !signTransaction) {
      setError("Please connect your wallet first");
      return;
    }

    if (!validateSolAmount()) {
      return;
    }

    if (!token || !devWallet) {
      setError("Receiver token or dev wallet not specified in URL.");
      return;
    }

    setIsLoading(true);
    setSuccess(false);
    setError(null);
    setTxSignature(null);

    try {
      // Step 1: Create the transaction on the backend
      const amountInLamports = Math.floor(parseFloat(solAmount) * 1e9);

      const donationData = {
        amount_lamports: amountInLamports,
        donor_pubkey: donaterAddress,
        streamer_wallet: devWallet,
        streamer_token_mint: token,
        message: message !== "" ? message : undefined,
      };

      console.log("Creating donation transaction:", donationData);

      const response = await sendDonation(donationData);
      console.log("Backend response:", response);

      if (!response.transaction?.transaction) {
        throw new Error("No transaction received from backend");
      }

      // Step 2: Decode the base64 transaction
      const transactionBuffer = Buffer.from(response.transaction.transaction, "base64");
      const transaction = VersionedTransaction.deserialize(transactionBuffer);

      console.log("Transaction decoded successfully");

      // Step 3: Sign the transaction with the connected wallet
      const signedTransaction = await signTransaction(transaction);
      console.log("Transaction signed successfully");

      // Step 4: Send the signed transaction to the network
      const signature = await connection.sendRawTransaction(signedTransaction.serialize(), {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      });

      console.log("Transaction submitted, signature:", signature);

      // Step 5: Confirm the transaction
      await connection.confirmTransaction(signature, "confirmed");
      console.log("Transaction confirmed!");

      setTxSignature(signature);
      setSuccess(true);
      setSolAmount("");
      setMessage("");
    } catch (err: any) {
      console.error("Transaction error:", err);

      let errorMessage = "Transaction failed";
      if (err.message?.includes("User rejected")) {
        errorMessage = "Transaction was cancelled by user";
      } else if (err.message?.includes("insufficient funds")) {
        errorMessage = "Insufficient SOL balance";
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(`❌ ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!token || !devWallet) {
    return (
      <div id="mainContent" className="container mx-auto max-w-2xl p-4 pt-8 md:p-8 md:pt-12">
        <div
          className="form-section w-full space-y-6 rounded-xl border border-config-form-border bg-config-form-bg p-6
            shadow-xl md:p-8"
        >
          <h1 className="text-center text-3xl font-bold text-red-500">Error: Missing Parameters</h1>
          <p className="mt-4 text-center">
            Please ensure your URL includes both <code>?token=...</code> and <code>&devWallet=...</code> parameters.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div id="mainContent" className="container mx-auto max-w-2xl p-4 pt-8 md:p-8 md:pt-12">
      <div className="mb-4 flex justify-center">
        <WalletMultiButton />
      </div>
      <div
        id="donation-form-container"
        className="form-section w-full space-y-6 rounded-xl border border-config-form-border bg-config-form-bg p-6
          shadow-xl md:p-8"
      >
        <h1 className="mb-2 text-center text-3xl font-bold text-white">Make a Donation</h1>

        <p id="donating-to" className="mb-6 text-center text-gray-400">
          You are donating to{" "}
          {tokenName ? (
            <span className="font-mono text-custom-pink">{decodeURIComponent(tokenName)}</span>
          ) : (
            <span className="font-mono text-custom-pink">{token}</span>
          )}{" "}
          <br />
          <span className="font-mono text-custom-pink">{token}</span>
        </p>

        <div className="mb-4 rounded-lg bg-blue-900/20 p-4">
          <h3 className="mb-2 text-sm font-semibold text-blue-300">🔥 Token Burn Integration</h3>
          <p className="text-xs text-blue-200">
            Your donation will be split: 80% to developer, 10% to burn STREAMDOTFUN token, 10% to burn streamer's token.
            We use Jupiter's swap engine to convert SOL to tokens before burning them.
          </p>
        </div>

        <form id="donation-form" className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="donater_address" className="mb-2 block text-sm font-semibold">
              Your Wallet Address
            </label>
            <input
              type="text"
              id="donater_address"
              name="donater_address"
              required
              readOnly
              maxLength={44}
              className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              value={donaterAddress}
              placeholder="Connect your wallet to fill this automatically"
              onChange={(e) => setDonaterAddress(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="sol_amount" className="mb-2 block text-sm font-semibold">
              SOL Amount
            </label>
            <input
              type="text"
              id="sol_amount"
              name="sol_amount"
              required
              className={`input w-full rounded-lg border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none ${
                solAmountError ? "border-red-500" : "border-config-input-border" }`}
              value={solAmount}
              onChange={(e) => setSolAmount(e.target.value)}
              onBlur={validateSolAmount}
              placeholder={`Minimum ${MIN_SOL_AMOUNT} SOL`}
            />
            {solAmountError && <div className="ml-1 mt-1 text-xs text-red-400">{solAmountError}</div>}
          </div>

          <div>
            <label htmlFor="message" className="mb-2 block text-sm font-semibold">
              Message (optional)
            </label>
            <textarea
              id="message"
              name="message"
              maxLength={255}
              className="textarea w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
                placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            ></textarea>
            <div id="char-counter" className="mt-1 text-right text-xs text-gray-400">
              {message.length}/255
            </div>
          </div>

          <button
            type="submit"
            id="submit-button"
            className="btn w-full border-none bg-custom-pink bg-opacity-75 text-white transition-colors
              hover:bg-custom-pink/50 disabled:bg-custom-pink/25 disabled:text-white"
            disabled={isLoading || !publicKey}
          >
            {isLoading ? (
              <span className="flex items-center justify-center">
                <span className="loading loading-spinner mr-2 text-white"></span>
                Processing Donation...
              </span>
            ) : !publicKey ? (
              <span>Connect Wallet to Donate</span>
            ) : (
              <span>Donate</span>
            )}
          </button>
        </form>
      </div>

      {success && (
        <div id="success-message" className="mt-4 rounded-lg bg-green-900/20 p-6 text-center">
          <div className="mb-2 text-xl text-green-400">✅ Donation Successful!</div>
          {txSignature && (
            <div className="text-sm text-green-300">
              <p className="mb-2">Transaction confirmed on Solana blockchain</p>
              <a
                href={`https://explorer.solana.com/tx/${txSignature}?cluster=devnet`}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all font-mono text-xs text-blue-400 underline hover:text-blue-300"
              >
                View on Solana Explorer: {txSignature}
              </a>
            </div>
          )}
        </div>
      )}

      {error && (
        <div id="error-message" className="mt-4 rounded-lg bg-red-900/20 p-6 text-center">
          <div className="text-xl text-red-400">{error}</div>
        </div>
      )}
    </div>
  );
};

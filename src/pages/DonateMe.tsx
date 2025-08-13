import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Connection, VersionedTransaction } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { cancelDonation, sendDonation, updateDonationSignature } from "../api/donate";
import { getDonationLinkByName, type DonationLinkData } from "../api/donationLink";
import { MIN_SOL_AMOUNT } from "../constants/numeric";

const DonationPageFinder = ({ initialLinkName = "" }: { initialLinkName?: string }) => {
  const navigate = useNavigate();
  const [searchLinkName, setSearchLinkName] = useState(initialLinkName);
  const [searchStatus, setSearchStatus] = useState<"idle" | "checking" | "found" | "notFound" | "error">("idle");

  useEffect(() => {
    const handler = setTimeout(async () => {
      if (!searchLinkName) {
        setSearchStatus("idle");
        return;
      }

      setSearchStatus("checking");
      try {
        const data = await getDonationLinkByName(searchLinkName);
        setSearchStatus(data ? "found" : "notFound");
      } catch (err) {
        console.error("Failed to fetch donation link data:", err);
        setSearchStatus("error");
      }
    }, 300); // 300ms debounce

    return () => {
      clearTimeout(handler);
    };
  }, [searchLinkName]);

  const handleLinkNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setSearchLinkName(newName);
    if (searchStatus === "error") {
      setSearchStatus("idle");
    }
  };

  const handleGoToPage = () => {
    if (searchStatus === "found") {
      navigate(`/donate-me/${searchLinkName}`);
    }
  };

  return (
    <div
      className="form-section w-full space-y-6 rounded-xl border border-config-form-border bg-config-form-bg p-6
        shadow-xl md:p-8"
    >
      <h1 className="text-center text-3xl font-bold text-white">Find a Donation Page</h1>
      <p className="mt-4 text-center text-gray-400">
        The donation page you're looking for was not found. Please check the name and try again.
      </p>
      <div className="space-y-4">
        <div>
          <label htmlFor="link_name_search" className="mb-2 block text-sm font-semibold">
            Donation Page Name
          </label>
          <input
            type="text"
            id="link_name_search"
            name="link_name_search"
            required
            className="input w-full rounded-lg border border-config-input-border bg-config-input-bg text-white
              placeholder-config-placeholder-text focus:border-custom-pink focus:outline-none"
            value={searchLinkName}
            onChange={handleLinkNameChange}
            placeholder="e.g., my-streamer-name"
          />
          <div className="ml-2 mt-2 flex h-4 items-center text-xs">
            {searchStatus === "checking" && <p className="text-gray-400">Checking...</p>}
            {searchStatus === "found" && <p className="text-green-400">Donation page found!</p>}
            {searchStatus === "notFound" && <p className="text-yellow-400">This donation page does not exist.</p>}
            {searchStatus === "error" && <p className="text-red-400">An error occurred while searching.</p>}
          </div>
        </div>
        <button
          onClick={handleGoToPage}
          disabled={searchStatus !== "found"}
          className="btn w-full border-none bg-custom-pink bg-opacity-75 text-white transition-colors
            hover:bg-custom-pink/50 disabled:bg-custom-pink/25 disabled:text-white"
        >
          Go to Donation Page
        </button>
      </div>
    </div>
  );
};

export const DonateMe = () => {
  const { publicKey, signTransaction } = useWallet();
  const { linkName } = useParams<{ linkName: string }>();

  // State for the fetched donation link configuration
  const [donationLinkData, setDonationLinkData] = useState<DonationLinkData | null>(null);

  // State for the page's loading and error status
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [donaterAddress, setDonaterAddress] = useState("");
  const [solAmount, setSolAmount] = useState("");
  const [message, setMessage] = useState("");
  const [solAmountError, setSolAmountError] = useState("");

  // State for the donation submission process
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txSignature, setTxSignature] = useState<string | null>(null);

  const connection = new Connection(import.meta.env.VITE_SOLANA_RPC_HOST);

  useEffect(() => {
    if (!linkName) {
      setIsPageLoading(false);
      setPageError("No donation page specified in the URL.");
      return;
    }

    const fetchLinkData = async () => {
      setIsPageLoading(true);
      setPageError(null);
      try {
        const data = await getDonationLinkByName(linkName);
        if (data) {
          setDonationLinkData(data);
        } else {
          setPageError(`The donation page for "${linkName}" could not be found.`);
        }
      } catch (err) {
        console.error("Failed to fetch donation link data:", err);
        setPageError("An error occurred while trying to load this page.");
      } finally {
        setIsPageLoading(false);
      }
    };

    fetchLinkData();
  }, [linkName]);

  useEffect(() => {
    setDonaterAddress(publicKey?.toBase58() ?? "");
  }, [publicKey]);

  const validateSolAmount = () => {
    setSolAmountError("");
    const amount = parseFloat(solAmount);
    const minAmount = donationLinkData?.min_donation_amount ?? MIN_SOL_AMOUNT;
    if (isNaN(amount)) {
      setSolAmountError("Donation amount must be a number.");
      return false;
    }
    if (amount < minAmount) {
      setSolAmountError(`The streamer has set the minimum donation amount to ${minAmount} SOL.`);
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!publicKey || !signTransaction || !donationLinkData) return;

    if (!validateSolAmount()) {
      return;
    }

    setIsLoading(true);
    setSuccess(false);
    setError(null);
    setTxSignature(null);

    let donationId: string | null = null;
    try {
      console.log("Starting donation process...");

      // Step 1: Create donation and get transaction
      const response = await sendDonation({
        amount_lamports: Math.floor(parseFloat(solAmount) * 1_000_000_000),
        donor_pubkey: publicKey.toString(),
        streamer_wallet: donationLinkData.streamer_wallet,
        streamer_token_mint: donationLinkData.streamer_token_mint,
        message: message !== "" ? message : undefined,
      });

      console.log("Donation created:", response);

      // Extract donation ID from response
      donationId = response.donation_id;
      if (!donationId) {
        throw new Error("No donation ID returned from server");
      }

      // Step 2: Decode the base64 transaction
      const transactionBuffer = Buffer.from(response.transaction, "base64");
      const transaction = VersionedTransaction.deserialize(transactionBuffer);

      console.log("Transaction decoded successfully");

      // 🔧 BLOCKHASH FIX: Get fresh blockhash and update transaction
      console.log("Getting fresh blockhash...");
      const latestBlockhash = await connection.getLatestBlockhash();

      // Update the transaction with fresh blockhash
      transaction.message.recentBlockhash = latestBlockhash.blockhash;
      console.log("Transaction updated with fresh blockhash");

      // Step 3: Sign the transaction with the connected wallet
      const signedTransaction = await signTransaction(transaction);
      console.log("Transaction signed successfully");

      // Step 4: Send the signed transaction to the network
      const signatureHash = await connection.sendRawTransaction(signedTransaction.serialize(), {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      });

      console.log("Transaction submitted, signature:", signatureHash);

      // Step 5: Update donation with signature in database
      await updateDonationSignature(donationId, signatureHash);
      console.log("Donation updated with signature");

      // Step 6: Confirm the transaction (reuse the same blockhash)
      await connection.confirmTransaction(
        {
          signature: signatureHash,
          blockhash: latestBlockhash.blockhash,
          lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
        },
        "confirmed",
      );
      console.log("Transaction confirmed!");

      setTxSignature(signatureHash);
      setSuccess(true);
      setSolAmount("");
      setMessage("");
    } catch (err: any) {
      console.error("Transaction error:", err);

      // TODO: send a cancel event to the backend
      let errorMessage = "Transaction failed";
      // Handle known wallet adapter errors first
      if (err.message?.includes("User rejected")) {
        errorMessage = "Transaction cancelled";
        if (donationId) {
          console.log(`Cancelling donation ${donationId} on the backend.`);
          await cancelDonation(donationId);
        }
      } else if (err.message?.includes("insufficient funds")) {
        errorMessage = "Insufficient SOL balance";
      } else if (err.message?.includes("Blockhash not found") || err.message?.includes("block height exceeded")) {
        errorMessage = "Transaction timed out because it wasn't confirmed in time. Please try again.";
      }
      // Handle our custom API errors
      else if (err.message?.includes("not enabled for donations during the beta period")) {
        errorMessage = "This token is not currently supported for donations. Thank you for your interest!";
      }
      // Fallback to the error message if it exists
      else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (isPageLoading) {
    return (
      <div id="mainContent" className="container mx-auto flex max-w-2xl justify-center p-4 pt-8 md:p-8 md:pt-12">
        <span className="loading loading-spinner loading-lg text-white"></span>
      </div>
    );
  }

  if (pageError || !donationLinkData) {
    return (
      <div id="mainContent" className="container mx-auto max-w-2xl p-4 pt-8 md:p-8 md:pt-12">
        <DonationPageFinder initialLinkName={linkName} />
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
          {donationLinkData.streamer_token_name ? (
            <>
              <span className="font-mono text-custom-pink">
                {decodeURIComponent(donationLinkData.streamer_token_name)}
              </span>
              <br />
              <span className="font-mono text-custom-pink">{donationLinkData.streamer_token_mint}</span>
            </>
          ) : (
            <span className="font-mono text-custom-pink">{donationLinkData.streamer_token_mint}</span>
          )}
        </p>

        <div className="mb-4 rounded-lg bg-blue-900/20 p-4">
          <h3 className="mb-2 text-sm font-semibold text-blue-300">🔥 Token Burn Integration</h3>
          <p className="text-xs text-blue-200">
            Your donation will be split into 3 parts: 80% to developer, 10% to burn STREAMDOTFUN token, 10% to burn
            streamer's token.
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
              placeholder={`Minimum ${donationLinkData?.min_donation_amount ?? MIN_SOL_AMOUNT} SOL`}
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
                href={`https://explorer.solana.com/tx/${txSignature}`}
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
          <div className="mb-2 text-xl font-bold text-red-400">❌ Donation Failed</div>
          <p className="text-red-300">{error}</p>
        </div>
      )}
    </div>
  );
};

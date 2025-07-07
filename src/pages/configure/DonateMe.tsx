import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
const MIN_SOL_AMOUNT = 0.01;

export const DonateMe = () => {
  const { publicKey } = useWallet();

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

  useEffect(() => {
    if (publicKey) {
      console.log("publicKey", publicKey.toBase58());
      setDonaterAddress(publicKey.toBase58());
    } else {
      setDonaterAddress("");
    }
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
    if (!validateSolAmount()) {
      return;
    }

    if (!token) {
      setError("Receiver token not specified in URL.");
      return;
    }

    setIsLoading(true);
    setSuccess(false);
    setError(null);

    try {
      console.log("sending donation", {
        donater_wallet_address: donaterAddress,
        streamer_token_address: token,
        streaner_dev_wallet_address: devWallet,
        sol_amount: parseFloat(solAmount),
        message: message || null,
      });

      setSuccess(true);
      setSolAmount("");
      setMessage("");
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      const errorMessage = err?.detail?.[0]?.msg || err?.detail || "Something went wrong.";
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
              hover:bg-custom-pink/50"
            disabled={isLoading || isGettingQuote}
          >
            {isGettingQuote ? (
              <span className="flex items-center justify-center">
                <span className="loading loading-spinner mr-2 text-white"></span>
                Getting Jupiter Quotes...
              </span>
            ) : isLoading ? (
              <span className="flex items-center justify-center">
                <span className="loading loading-spinner mr-2 text-white"></span>
                Processing Donation...
              </span>
            ) : (
              <span>Donate</span>
            )}
          </button>
        </form>
      </div>
      {success && (
        <div id="success-message" className="p-8 text-center text-xl text-green-400">
          ✅ Donation sent!
        </div>
      )}
      {error && (
        <div id="error-message" className="p-8 text-center text-xl text-red-400">
          {error}
        </div>
      )}
    </div>
  );
};

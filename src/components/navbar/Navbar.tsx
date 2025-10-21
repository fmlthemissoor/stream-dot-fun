import { useState, useRef, useEffect } from "react";
import { FaTelegramPlane, FaUser } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { Link } from "react-router-dom";
import { useWalletConnect } from "../../hooks/useWalletConnect";
import { useWalletAuth } from "../../hooks/useWalletAuth";

export const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const { isConnecting, connect: connectWallet } = useWalletConnect();
  const { isAuthenticated, isAuthenticating, walletAddress, logout, error } = useWalletAuth();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleConnect = async () => {
    try {
      await connectWallet();
    } catch (err) {
      console.error("Failed to connect wallet:", err);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsUserDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const formatWalletAddress = (address: string) => {
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  };

  return (
    <>
      <nav
        className="relative top-0 z-20 flex items-center justify-between border-b border-config-form-border
          bg-transparent p-4"
      >
        <Link to="/" className="ml-2 flex-shrink-0">
          <img src="/images/logo_white.png" alt="stream dot fun logo" className="h-4 w-auto" />
        </Link>

        <div className="mr-2 py-2 xl:hidden">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex items-center justify-center text-white focus:outline-none"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </button>
        </div>

        <div className="hidden xl:mr-4 xl:flex xl:items-center xl:space-x-2">
          <Link to="/" className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink">
            Home
          </Link>

          <Link to="/explore" className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink">
            Explore
          </Link>

          <Link to="/configure/buy-bot" className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink">
            Configure
          </Link>

          <a
            href="https://streamdotfun.gitbook.io/streamdotfun"
            target="_blank"
            rel="noreferrer"
            className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Documentation
          </a>

          <a
            href="https://t.me/streamdotfun_entry"
            target="_blank"
            rel="noreferrer"
            className="flex items-center px-2 text-white transition-colors hover:text-custom-pink"
          >
            <FaTelegramPlane size="1.25em" />
          </a>

          <a
            href="https://x.com/streamdotfun"
            target="_blank"
            rel="noreferrer"
            className="flex items-center pl-2 text-white transition-colors hover:text-custom-pink"
          >
            <FaXTwitter size="1.25em" />
          </a>

          {/* Auth buttons */}
          {!isAuthenticated ? (
            <div className="flex items-center pl-4">
              <button
                onClick={handleConnect}
                disabled={isConnecting || isAuthenticating}
                className="rounded bg-custom-pink px-4 py-2 text-sm font-semibold text-white transition-colors
                  hover:bg-custom-pink/80 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isConnecting ? "Connecting..." : isAuthenticating ? "Logging in..." : "Login using Wallet"}
              </button>
              {error && <div className="ml-2 text-xs text-red-400">{error}</div>}
            </div>
          ) : null}

          {isAuthenticated && (
            <div className="relative pl-4" ref={dropdownRef}>
              <button
                onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                className="flex items-center space-x-2 rounded border border-white/30 bg-white/10 px-3 py-2 text-sm
                  text-white transition-colors hover:bg-white/20"
              >
                <FaUser size="0.875em" />
                <span className="hidden lg:inline">{walletAddress && formatWalletAddress(walletAddress)}</span>
                <svg
                  className={`h-4 w-4 transition-transform ${isUserDropdownOpen ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Dropdown menu */}
              {isUserDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 rounded-lg border border-config-form-border bg-config-form-bg
                    py-2 shadow-xl"
                >
                  <div className="border-b border-config-form-border px-4 py-2">
                    <div className="text-xs text-gray-400">Connected wallet</div>
                    <div className="truncate font-mono text-sm text-white">{walletAddress}</div>
                  </div>
                  <button
                    onClick={() => {
                      setIsUserDropdownOpen(false);
                      handleLogout();
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-white transition-colors hover:bg-custom-pink"
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-20 bg-black bg-opacity-50 transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
        ></div>
      )}

      <div
        className={`fixed left-0 top-0 z-30 h-full w-64 transform border-r border-config-form-border bg-black
          transition-transform duration-300 ease-in-out xl:hidden ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full" }`}
      >
        <div className="mt-8 p-5">
          {/* Auth section - Mobile */}
          <div className="mb-6 rounded-lg border border-config-form-border bg-white/5 p-4">
            {!isAuthenticated ? (
              <>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleConnect();
                  }}
                  disabled={isConnecting || isAuthenticating}
                  className="w-full rounded bg-custom-pink px-4 py-2 text-sm font-semibold text-white transition-colors
                    hover:bg-custom-pink/80 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isConnecting ? "Connecting..." : isAuthenticating ? "Logging in..." : "Login using Wallet"}
                </button>
                {error && <div className="mt-2 text-xs text-red-400">{error}</div>}
              </>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="text-xs text-gray-400">Connected wallet</div>
                  <div className="truncate font-mono text-sm text-white">{walletAddress}</div>
                </div>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full rounded border border-white px-3 py-2 text-sm text-white transition-colors
                    hover:bg-white hover:text-black"
                >
                  Disconnect
                </button>
              </div>
            )}
          </div>

          <Link
            to="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Home
          </Link>

          <Link
            to="/explore"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Explore
          </Link>

          <Link
            to="/configure/buy-bot"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Configure
          </Link>

          <a
            href="https://streamdotfun.gitbook.io/streamdotfun"
            target="_blank"
            rel="noreferrer"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Documentation
          </a>

          <a
            href="https://t.me/streamdotfun_entry"
            target="_blank"
            rel="noreferrer"
            className="flex items-center rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <FaTelegramPlane className="mr-2" /> Telegram
          </a>

          <a
            href="https://x.com/streamdotfun"
            target="_blank"
            rel="noreferrer"
            className="flex items-center rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <FaXTwitter className="mr-2" /> Twitter
          </a>
        </div>
      </div>
    </>
  );
};

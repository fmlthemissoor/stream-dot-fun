import { useState } from "react";
import { FaTelegramPlane } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { Link } from "react-router-dom";

export const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isConfigureOpen, setIsConfigureOpen] = useState(false);

  return (
    <>
      <nav
        className="relative top-0 z-20 flex items-center justify-between border-b border-config-form-border bg-transparent p-4"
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
          {/* Configure Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setIsConfigureOpen(true)}
            onMouseLeave={() => setIsConfigureOpen(false)}
          >
            <button
              className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink flex items-center gap-1"
              aria-haspopup="true"
              aria-expanded={isConfigureOpen}
              type="button"
            >
              Configure
              <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
            </button>
            {isConfigureOpen && (
              <>
                {/* Invisible bridge to prevent gap issues */}
                <div 
                  className="absolute left-0 top-full w-48 h-2 bg-transparent"
                  onMouseEnter={() => setIsConfigureOpen(true)}
                  onMouseLeave={() => setIsConfigureOpen(false)}
                />
                <div 
                  className="absolute left-0 mt-2 w-48 rounded-lg border border-config-form-border bg-black shadow-lg z-50"
                  onMouseEnter={() => setIsConfigureOpen(true)}
                  onMouseLeave={() => setIsConfigureOpen(false)}
                >
                  <Link to="/configure/buy-bot" className="block px-4 py-2 text-white hover:bg-custom-pink rounded-t-lg">Buy Bot</Link>
                  <Link to="/configure/market-cap" className="block px-4 py-2 text-white hover:bg-custom-pink">Market Cap</Link>
                  <Link to="/configure/chat" className="block px-4 py-2 text-white hover:bg-custom-pink">Chat</Link>
                  <Link to="/configure/donations" className="block px-4 py-2 text-white hover:bg-custom-pink">Donations</Link>
                  <span className="block px-4 py-2 text-gray-500 cursor-not-allowed">Burn Goals</span>
                  <span className="block px-4 py-2 text-gray-500 cursor-not-allowed rounded-b-lg">Subathon</span>
                </div>
              </>
            )}
          </div>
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
          <Link
            to="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Home
          </Link>
          <Link
            to="/configure/buy-bot"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Buy Bot
          </Link>
          <Link
            to="/configure/market-cap"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Market Cap
          </Link>
          <Link
            to="/configure/chat"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Chat
          </Link>
          <Link
            to="/configure/donations"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Donations
          </Link>
          <span className="block cursor-not-allowed rounded px-4 py-2 text-gray-500 opacity-50">Burn Goals</span>
          <span className="block cursor-not-allowed rounded px-4 py-2 text-gray-500 opacity-50">Subathon</span>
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
            className="block flex items-center rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            <FaTelegramPlane className="mr-2" />
            Telegram
          </a>
          <a
            href="https://x.com/streamdotfun"
            target="_blank"
            rel="noreferrer"
            className="block flex items-center rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            <FaXTwitter className="mr-2" />
            (Twitter)
          </a>
        </div>
      </div>
    </>
  );
};

import { useState } from "react";
import { FaTelegramPlane } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { Link } from "react-router-dom";

export const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <>
      <nav className="border-config-form-border relative top-0 z-20 flex items-center justify-between border-b bg-transparent p-4">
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
          <Link to="/configure/buy-bot" className="hover:bg-custom-pink rounded px-2 py-2 text-white transition-colors">
            Buy Bot
          </Link>
          <Link
            to="/configure/market-cap"
            className="hover:bg-custom-pink rounded px-2 py-2 text-white transition-colors"
          >
            Market Cap
          </Link>
          <span className="cursor-not-allowed rounded px-2 py-2 text-gray-500 opacity-50">Subathon</span>
          <span className="cursor-not-allowed rounded px-2 py-2 text-gray-500 opacity-50">Chat</span>
          <span className="cursor-not-allowed rounded px-2 py-2 text-gray-500 opacity-50">Donations</span>
          <a
            href="https://streamdotfun.gitbook.io/streamdotfun"
            target="_blank"
            rel="noreferrer"
            className="hover:bg-custom-pink rounded px-2 py-2 text-white transition-colors"
          >
            Documentation
          </a>
          <a
            href="https://t.me/streamdotfun_entry"
            target="_blank"
            rel="noreferrer"
            className="hover:text-custom-pink flex items-center px-2 text-white transition-colors"
          >
            <FaTelegramPlane size="1.25em" />
          </a>
          <a
            href="https://x.com/streamdotfun"
            target="_blank"
            rel="noreferrer"
            className="hover:text-custom-pink flex items-center pl-2 text-white transition-colors"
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
        className={`border-config-form-border fixed top-0 left-0 z-30 h-full w-64 transform border-r bg-black transition-transform duration-300 ease-in-out xl:hidden ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="mt-8 p-5">
          <Link
            to="/configure/buy-bot"
            onClick={() => setIsMobileMenuOpen(false)}
            className="hover:bg-custom-pink block rounded px-4 py-2 text-white transition-colors"
          >
            Buy Bot
          </Link>
          <Link
            to="/configure/market-cap"
            onClick={() => setIsMobileMenuOpen(false)}
            className="hover:bg-custom-pink block rounded px-4 py-2 text-white transition-colors"
          >
            Market Cap
          </Link>
          <span className="block cursor-not-allowed rounded px-4 py-2 text-gray-500 opacity-50">Subathon</span>
          <span className="block cursor-not-allowed rounded px-4 py-2 text-gray-500 opacity-50">Chat</span>
          <span className="block cursor-not-allowed rounded px-4 py-2 text-gray-500 opacity-50">Donations</span>
          <a
            href="https://streamdotfun.gitbook.io/streamdotfun"
            target="_blank"
            rel="noreferrer"
            onClick={() => setIsMobileMenuOpen(false)}
            className="hover:bg-custom-pink block rounded px-4 py-2 text-white transition-colors"
          >
            Documentation
          </a>
          <a
            href="https://t.me/streamdotfun_entry"
            target="_blank"
            rel="noreferrer"
            className="hover:bg-custom-pink block flex items-center rounded px-4 py-2 text-white transition-colors"
          >
            <FaTelegramPlane className="mr-2" />
            Telegram
          </a>
          <a
            href="https://x.com/streamdotfun"
            target="_blank"
            rel="noreferrer"
            className="hover:bg-custom-pink block flex items-center rounded px-4 py-2 text-white transition-colors"
          >
            <FaXTwitter className="mr-2" />
            (Twitter)
          </a>
        </div>
      </div>
    </>
  );
}; 
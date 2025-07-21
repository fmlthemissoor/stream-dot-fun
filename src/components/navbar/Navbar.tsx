import { useState } from "react";
import { FaTelegramPlane } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { Link } from "react-router-dom";

export const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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
          <Link to="/configure/buy-bot" className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink">
            Configure
          </Link>
          <Link to="/configure/chat" className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink">
            Chat
          </Link>
          <Link
            to="/configure/donations"
            className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Donations
          </Link>
          <Link
            to="/configure/subathon"
            className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Subathon
          </Link>
          <Link to="/configure/burn" className="rounded px-2 py-2 text-white transition-colors hover:bg-custom-pink">
            Burn Goals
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
            Configure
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
          <Link
            to="/configure/subathon"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Subathon
          </Link>
          <Link
            to="/configure/burn"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block rounded px-4 py-2 text-white transition-colors hover:bg-custom-pink"
          >
            Burn Goals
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

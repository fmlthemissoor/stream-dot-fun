import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FaRocket,
  FaChartLine,
  FaComments,
  FaHeart,
  FaFire,
  FaClock,
  FaArrowLeft,
  FaBook,
  FaTelegram,
  FaTimes,
} from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";

const configurePages = [
  {
    path: "/configure/buy-bot",
    name: "Buy Bot",
    icon: FaRocket,
    description: "Real-time buy alerts",
  },
  {
    path: "/configure/market-cap",
    name: "Market Cap",
    icon: FaChartLine,
    description: "Live market data",
  },
  {
    path: "/configure/chat",
    name: "Chat Widget",
    icon: FaComments,
    description: "Chat integration",
  },
  {
    path: "/configure/donations",
    name: "Donations",
    icon: FaHeart,
    description: "Crypto donations",
  },
  {
    path: "/configure/burn-goals",
    name: "Burn Goals",
    icon: FaFire,
    description: "Token burn tracking",
  },
  {
    path: "/configure/subathon",
    name: "Subathon",
    icon: FaClock,
    description: "Timer & goals",
  },
];

interface ConfigureSubMenuProps {
  open?: boolean;
  onClose?: () => void;
  isMobile?: boolean;
}

export const ConfigureSubMenu: React.FC<ConfigureSubMenuProps> = ({ open = true, onClose, isMobile = false }) => {
  const location = useLocation();
  const currentPath = location.pathname;

  // Mobile: show overlay and slide-in sidebar
  if (isMobile) {
    return (
      <>
        {/* Backdrop */}
        <div
          className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-200 ${
            open
                ? "opacity-100"
                : "pointer-events-none opacity-0"
           }`}
          onClick={onClose}
        />
        {/* Sidebar */}
        <div
          className={`fixed left-0 top-0 z-50 flex h-full w-64 transform flex-col rounded-r-xl border-r
            border-config-form-border bg-config-form-bg shadow-xl transition-transform duration-200
            ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex items-center justify-between border-b border-config-form-border p-4">
            <Link
              to="/"
              className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium text-gray-300 transition-all
                duration-200 hover:bg-white/10 hover:text-white"
              onClick={onClose}
            >
              <FaArrowLeft className="text-base" />
              <span>Back to Home</span>
            </Link>
            <button
              onClick={onClose}
              className="ml-2 rounded p-2 text-gray-400 hover:bg-white/10 hover:text-white focus:outline-none"
            >
              <FaTimes className="text-lg" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="mb-4">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-gray-400">Configure</h3>
            </div>
            <div className="flex flex-col gap-2">
              {configurePages.map((page) => {
                const Icon = page.icon;
                const isActive = currentPath === page.path;
                return (
                  <Link
                    key={page.path}
                    to={page.path}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all
                    duration-200 ${
                    isActive
                        ? "bg-custom-pink text-white shadow-lg"
                        : "text-gray-300 hover:bg-white/10 hover:text-white"
                    }`}
                    onClick={onClose}
                  >
                    <Icon className={`text-base ${isActive ? "text-white" : "text-gray-400"}`} />
                    <div className="flex flex-col">
                      <span className="font-medium">{page.name}</span>
                      <span className={`text-xs ${isActive ? "text-white/80" : "text-gray-500"}`}>
                        {page.description}
                      </span>
                    </div>
                    {isActive && <div className="ml-auto h-2 w-2 animate-pulse rounded-full bg-white"></div>}
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="border-t border-config-form-border p-4">
            <div className="mb-4">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-gray-400">Resources</h3>
            </div>
            <div className="flex flex-col gap-2">
              <a
                href="https://streamdotfun.gitbook.io/streamdotfun"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                  duration-200 hover:bg-white/10 hover:text-white"
              >
                <FaBook className="text-base" />
                <span>Documentation</span>
              </a>
              <a
                href="https://t.me/streamdotfun_entry"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                  duration-200 hover:bg-white/10 hover:text-white"
              >
                <FaTelegram className="text-base" />
                <span>Telegram</span>
              </a>
              <a
                href="https://x.com/streamdotfun"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                  duration-200 hover:bg-white/10 hover:text-white"
              >
                <FaXTwitter className="text-base" />
                <span>Twitter</span>
              </a>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Desktop: render as before
  return (
    <div className="fixed left-0 top-0 z-50 h-full w-64">
      <div className="h-full rounded-r-xl border-r border-config-form-border bg-config-form-bg shadow-xl">
        <div className="flex h-full flex-col">
          {/* Back to Home Section */}
          <div className="border-b border-config-form-border p-4">
            <Link
              to="/"
              className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                duration-200 hover:bg-white/10 hover:text-white"
            >
              <FaArrowLeft className="text-base" />
              <span>Back to Home</span>
            </Link>
          </div>
          {/* Configure Section */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="mb-4">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-gray-400">Configure</h3>
            </div>
            <div className="flex flex-col gap-2">
              {configurePages.map((page) => {
                const Icon = page.icon;
                const isActive = currentPath === page.path;
                return (
                  <Link
                    key={page.path}
                    to={page.path}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all
                    duration-200 ${
                    isActive
                        ? "bg-custom-pink text-white shadow-lg"
                        : "text-gray-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className={`text-base ${isActive ? "text-white" : "text-gray-400"}`} />
                    <div className="flex flex-col">
                      <span className="font-medium">{page.name}</span>
                      <span className={`text-xs ${isActive ? "text-white/80" : "text-gray-500"}`}>
                        {page.description}
                      </span>
                    </div>
                    {isActive && <div className="ml-auto h-2 w-2 animate-pulse rounded-full bg-white"></div>}
                  </Link>
                );
              })}
            </div>
          </div>
          {/* Documentation & Social Links Section */}
          <div className="border-t border-config-form-border p-4">
            <div className="mb-4">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-gray-400">Resources</h3>
            </div>
            <div className="flex flex-col gap-2">
              <a
                href="https://streamdotfun.gitbook.io/streamdotfun"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                  duration-200 hover:bg-white/10 hover:text-white"
              >
                <FaBook className="text-base" />
                <span>Documentation</span>
              </a>
              <a
                href="https://t.me/streamdotfun_entry"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                  duration-200 hover:bg-white/10 hover:text-white"
              >
                <FaTelegram className="text-base" />
                <span>Telegram</span>
              </a>
              <a
                href="https://x.com/streamdotfun"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                  duration-200 hover:bg-white/10 hover:text-white"
              >
                <FaXTwitter className="text-base" />
                <span>Twitter</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

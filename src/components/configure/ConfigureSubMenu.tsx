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
  FaTelegramPlane,
  FaTimes,
} from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { LuPanelLeft } from "react-icons/lu";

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
    path: "/configure/burn",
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
  isCollapsed?: boolean;
  setIsCollapsed?: (isCollapsed: boolean) => void;
}

export const ConfigureSubMenu: React.FC<ConfigureSubMenuProps> = ({
  open = true,
  onClose,
  isMobile = false,
  isCollapsed = false,
  setIsCollapsed,
}) => {
  const location = useLocation();
  const currentPath = location.pathname;

  // Mobile: show overlay and slide-in sidebar
  if (isMobile) {
    return (
      <>
        {/* Backdrop */}
        <div
          className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-200 ${
            open ? "opacity-100" : "pointer-events-none opacity-0" }`}
          onClick={onClose}
        />
        {/* Sidebar */}
        <div
          className={`fixed left-0 top-0 z-50 flex h-full w-64 transform flex-col border-r border-config-form-border
            bg-black transition-transform duration-300 ease-in-out ${open ? "translate-x-0" : "-translate-x-full"}`}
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
                    } ${isCollapsed ? "justify-center" : ""}`}
                    onClick={onClose}
                  >
                    <Icon
                      className={`text-base transition-all ${isActive ? "text-white" : "text-gray-400"} ${
                      isCollapsed ? "text-xl" : "" }`}
                    />
                    <div className={`flex flex-col ${isCollapsed ? "hidden" : ""}`}>
                      <span className="font-medium">{page.name}</span>
                      <span className={`text-xs ${isActive ? "text-white/80" : "text-gray-500"}`}>
                        {page.description}
                      </span>
                    </div>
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
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300
                  transition-all duration-200 hover:bg-white/10 hover:text-white ${ isCollapsed ? "justify-center" : ""
                  }`}
              >
                <FaBook className={`text-base transition-all ${isCollapsed ? "text-xl" : ""}`} />
                <span className={`${isCollapsed ? "hidden" : ""}`}>Documentation</span>
              </a>
              <a
                href="https://t.me/streamdotfun_entry"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300
                  transition-all duration-200 hover:bg-white/10 hover:text-white ${ isCollapsed ? "justify-center" : ""
                  }`}
              >
                <FaTelegramPlane className={`text-base transition-all ${isCollapsed ? "text-xl" : ""}`} size="1rem" />
                <span className={`${isCollapsed ? "hidden" : ""}`}>Telegram</span>
              </a>
              <a
                href="https://x.com/streamdotfun"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300
                  transition-all duration-200 hover:bg-white/10 hover:text-white ${ isCollapsed ? "justify-center" : ""
                  }`}
              >
                <FaXTwitter className={`text-base transition-all ${isCollapsed ? "text-xl" : ""}`} />
                <span className={`${isCollapsed ? "hidden" : ""}`}>Twitter</span>
              </a>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Desktop: render as before
  return (
    <div className={`fixed left-0 top-0 z-50 h-full transition-all duration-300 ${isCollapsed ? "w-20" : "w-64"}`}>
      <div className="h-full border-r border-config-form-border bg-config-form-bg shadow-xl">
        <div className="flex h-full flex-col">
          <div className="border-b border-config-form-border p-4">
            <div
              onClick={() => setIsCollapsed?.(!isCollapsed)}
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                duration-200 hover:bg-white/10 hover:text-white ${isCollapsed ? "justify-center" : ""}`}
            >
              <LuPanelLeft className="h-5 min-h-5 w-5 min-w-5" />
              <span className={isCollapsed ? "hidden" : ""}>Collapse</span>
            </div>
          </div>
          {/* Back to Home Section */}
          <div className="border-b border-config-form-border p-4">
            <Link
              to="/"
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300 transition-all
                duration-200 hover:bg-white/10 hover:text-white ${isCollapsed ? "justify-center" : ""}`}
            >
              <FaArrowLeft className={`text-base transition-all ${isCollapsed ? "text-xl" : ""}`} />
              <span className={isCollapsed ? "hidden" : ""}>Back to Home</span>
            </Link>
          </div>
          {/* Configure Section */}
          <div className={`flex-1 overflow-y-auto ${isCollapsed ? "px-4" : "p-4"}`}>
            <div className="mb-4">
              <h3
                className={`mb-3 text-sm font-semibold uppercase tracking-widest text-gray-400 ${
                  isCollapsed ? "hidden" : "" }`}
              >
                Configure
              </h3>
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
                    } ${isCollapsed ? "justify-center" : ""}`}
                  >
                    <Icon
                      className={`text-base transition-all ${isActive ? "text-white" : "text-gray-400"} ${
                      isCollapsed ? "text-xl" : "" }`}
                    />
                    <div className={`flex flex-col ${isCollapsed ? "hidden" : ""}`}>
                      <span className="font-medium">{page.name}</span>
                      <span className={`text-xs ${isActive ? "text-white/80" : "text-gray-500"}`}>
                        {page.description}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
          {/* Documentation & Social Links Section */}
          <div className="border-t border-config-form-border p-4">
            <div className={`${isCollapsed ? "mb-0" : "mb-4"}`}>
              <h3
                className={`mb-3 text-sm font-semibold uppercase tracking-widest text-gray-400 ${
                  isCollapsed ? "hidden" : "" }`}
              >
                Resources
              </h3>
            </div>
            <div className="flex flex-col gap-2">
              <a
                href="https://streamdotfun.gitbook.io/streamdotfun"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300
                  transition-all duration-200 hover:bg-white/10 hover:text-white ${ isCollapsed ? "justify-center" : ""
                  }`}
              >
                <FaBook className={`text-base transition-all ${isCollapsed ? "text-xl" : ""}`} />
                <span className={`${isCollapsed ? "hidden" : ""}`}>Documentation</span>
              </a>
              <a
                href="https://t.me/streamdotfun_entry"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300
                  transition-all duration-200 hover:bg-white/10 hover:text-white ${ isCollapsed ? "justify-center" : ""
                  }`}
              >
                <FaTelegramPlane className={`text-base transition-all ${isCollapsed ? "text-xl" : ""}`} />
                <span className={`${isCollapsed ? "hidden" : ""}`}>Telegram</span>
              </a>
              <a
                href="https://x.com/streamdotfun"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-300
                  transition-all duration-200 hover:bg-white/10 hover:text-white ${ isCollapsed ? "justify-center" : ""
                  }`}
              >
                <FaXTwitter className={`text-base transition-all ${isCollapsed ? "text-xl" : ""}`} />
                <span className={`${isCollapsed ? "hidden" : ""}`}>Twitter</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

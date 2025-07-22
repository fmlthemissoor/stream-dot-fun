import { Outlet } from "react-router-dom";
import { useState, useEffect } from "react";

import { ConfigureSubMenu } from "./configure/ConfigureSubMenu";

export const WithConfigureLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Prevent body scroll when sidebar is open on small screens
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-black font-sans text-white">
      {/* Hamburger menu for small screens, hidden when sidebar is open */}
      <button
        className={`fixed left-6 top-6 z-40 flex items-center justify-center text-white focus:outline-none md:hidden ${
          sidebarOpen ? "pointer-events-none opacity-0" : "opacity-100" }`}
        onClick={() => setSidebarOpen(true)}
        aria-label="Open sidebar"
        aria-controls="configure-sidebar"
        aria-expanded={sidebarOpen}
        aria-hidden={sidebarOpen}
        tabIndex={sidebarOpen ? -1 : 0}
      >
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
        </svg>
      </button>
      {/* Sidebar: overlay for small screens, fixed for md+ */}
      <div className="md:hidden">
        <ConfigureSubMenu open={sidebarOpen} onClose={() => setSidebarOpen(false)} isMobile={true} />
      </div>
      <div className="hidden md:block" id="configure-sidebar">
        <ConfigureSubMenu isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
      </div>
      {/* Main content: center on small screens if sidebar closed, left margin for sidebar on md+ */}
      <main
        className={`relative z-10 flex min-h-screen flex-col items-center pt-16 transition-all duration-300
          md:pointer-events-auto md:block md:h-auto md:select-auto md:items-start md:overflow-auto md:pt-0 ${
          sidebarOpen ? "pointer-events-none h-screen select-none overflow-hidden" : "" }
          ${isCollapsed ? "md:ml-20" : "md:ml-64"}`}
      >
        <div
          className={`w-full ${sidebarOpen ? "pointer-events-none" : "mx-auto max-w-3xl"} md:pointer-events-auto md:mx-0
            md:max-w-none`}
        >
          <Outlet />
        </div>
      </main>
    </div>
  );
};

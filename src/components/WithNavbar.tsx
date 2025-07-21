import { Outlet } from "react-router-dom";
import { Navbar } from "./navbar/Navbar";

export const WithNavbar = () => {
  return (
    <div className="min-h-screen bg-black font-sans text-white">
      <Navbar />
      <main className="relative z-10">
        <Outlet />
      </main>
    </div>
  );
};

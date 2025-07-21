import { Link } from "react-router-dom";
import { FaRocket, FaChartLine, FaComments, FaHeart, FaFire, FaClock, FaArrowRight } from "react-icons/fa";
import { FiLink } from "react-icons/fi";
import { TbPill } from "react-icons/tb";

export const Home = () => {
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section
        className="relative -mt-12 flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 pt-16"
      >
        <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center text-center">
          <img
            src="/images/logo_wide.png"
            alt="streamdotfun logo"
            className="mx-auto mb-6 h-auto w-full max-w-lg sm:mb-8 sm:max-w-xl"
            style={{ imageRendering: "pixelated" }}
          />
          <h2 className="mb-3 text-xl font-bold text-white sm:mb-4 sm:text-2xl md:text-3xl">
            Top <span className="text-custom-pink">pump.fun</span> Creator Toolkit
          </h2>
          <p className="mx-auto mb-6 max-w-2xl text-base text-gray-300 sm:mb-8 sm:text-lg md:text-xl">
            Show live market data, handle donations, and engage your audience like never before.
          </p>
          <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row sm:gap-4">
            <Link
              to="/configure/buy-bot"
              className="btn btn-primary flex w-full items-center justify-center border-custom-pink bg-custom-pink px-6
                py-3 text-sm text-white outline-none hover:bg-pink-600 focus:outline-none sm:w-auto sm:px-8
                sm:text-base"
            >
              Get Started
            </Link>
            <a
              href="https://streamdotfun.gitbook.io/streamdotfun"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline flex w-full items-center justify-center border-gray-500 px-6 py-3 text-sm
                text-gray-300 outline-none hover:bg-gray-700 hover:text-white focus:outline-none sm:w-auto sm:px-8
                sm:text-base"
            >
              View Documentation
            </a>
          </div>
        </div>
      </section>

      {/* Widget Showcase Section */}
      <section className="px-4 py-12 sm:py-16 md:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 text-center sm:mb-12">
            <h2 className="mb-2 text-xl font-bold text-white sm:text-2xl md:text-3xl">Available Widgets</h2>
            <p className="mx-auto max-w-2xl text-sm text-gray-300 sm:text-base md:text-lg">
              Choose from our collection of interactive widgets designed for pump.fun streamers
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 md:grid-cols-2 lg:grid-cols-3">
            {/* Buy Bot */}
            <div
              className="flex min-h-[200px] flex-col rounded-2xl border border-white/20 bg-black p-6 shadow-lg
                sm:min-h-[240px] sm:p-8"
            >
              <div className="mb-4 flex items-center sm:mb-6">
                <span
                  className="mr-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mr-4 sm:p-4"
                >
                  <FaRocket className="text-xl text-custom-pink sm:text-2xl" />
                </span>
                <span className="text-lg font-bold text-white sm:text-xl">Buy Bot</span>
              </div>
              <p className="mb-4 text-sm text-gray-300 sm:mb-6 sm:text-base">
                Real-time buy alerts with customizable tiers and animations
              </p>
              <Link
                to="/configure/buy-bot"
                className="btn flex w-full items-center justify-center gap-2 rounded-lg bg-custom-pink text-sm
                  font-semibold text-white sm:text-base"
              >
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Market Cap */}
            <div
              className="flex min-h-[200px] flex-col rounded-2xl border border-white/20 bg-black p-6 shadow-lg
                sm:min-h-[240px] sm:p-8"
            >
              <div className="mb-4 flex items-center sm:mb-6">
                <span
                  className="mr-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mr-4 sm:p-4"
                >
                  <FaChartLine className="text-xl text-custom-pink sm:text-2xl" />
                </span>
                <span className="text-lg font-bold text-white sm:text-xl">Market Cap</span>
              </div>
              <p className="mb-4 text-sm text-gray-300 sm:mb-6 sm:text-base">
                Live market cap display with custom goals
              </p>
              <Link
                to="/configure/market-cap"
                className="btn flex w-full items-center justify-center gap-2 rounded-lg bg-custom-pink text-sm
                  font-semibold text-white sm:text-base"
              >
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Chat Widget */}
            <div
              className="flex min-h-[200px] flex-col rounded-2xl border border-white/20 bg-black p-6 shadow-lg
                sm:min-h-[240px] sm:p-8"
            >
              <div className="mb-4 flex items-center sm:mb-6">
                <span
                  className="mr-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mr-4 sm:p-4"
                >
                  <FaComments className="text-xl text-custom-pink sm:text-2xl" />
                </span>
                <span className="text-lg font-bold text-white sm:text-xl">Chat Widget</span>
              </div>
              <p className="mb-4 text-sm text-gray-300 sm:mb-6 sm:text-base">
                Real-time chat integration for your stream
              </p>
              <Link
                to="/configure/chat"
                className="btn flex w-full items-center justify-center gap-2 rounded-lg bg-custom-pink text-sm
                  font-semibold text-white sm:text-base"
              >
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Donations */}
            <div
              className="flex min-h-[200px] flex-col rounded-2xl border border-white/20 bg-black p-6 shadow-lg
                sm:min-h-[240px] sm:p-8"
            >
              <div className="mb-4 flex items-center sm:mb-6">
                <span
                  className="mr-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mr-4 sm:p-4"
                >
                  <FaHeart className="text-xl text-custom-pink sm:text-2xl" />
                </span>
                <span className="text-lg font-bold text-white sm:text-xl">Donations</span>
              </div>
              <p className="mb-4 text-sm text-gray-300 sm:mb-6 sm:text-base">
                Donation system with alerts and text-to-speech
              </p>
              <Link
                to="/configure/donations"
                className="btn flex w-full items-center justify-center gap-2 rounded-lg bg-custom-pink text-sm
                  font-semibold text-white sm:text-base"
              >
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Burn Goals */}
            <div
              className="flex min-h-[200px] flex-1 flex-col justify-between rounded-2xl border border-white/20 bg-black
                p-6 shadow-lg sm:min-h-[240px] sm:p-8"
            >
              <div className="mb-4 flex items-center sm:mb-6">
                <span
                  className="mr-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mr-4 sm:p-4"
                >
                  <FaFire className="text-xl text-custom-pink sm:text-2xl" />
                </span>
                <span className="text-lg font-bold text-white sm:text-xl">Burn Goals</span>
              </div>
              <p className="mb-4 text-sm text-gray-300 sm:mb-6 sm:text-base">Token burn tracking with custom goals</p>
              <Link
                to="/configure/burn-goals"
                className="btn flex w-full items-center justify-center gap-2 rounded-lg bg-custom-pink text-sm
                  font-semibold text-white sm:text-base"
              >
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Subathon */}
            <div
              className="flex min-h-[200px] flex-1 flex-col justify-between rounded-2xl border border-white/20 bg-black
                p-6 shadow-lg sm:min-h-[240px] sm:p-8"
            >
              <div className="mb-4 flex items-center sm:mb-6">
                <span
                  className="mr-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mr-4 sm:p-4"
                >
                  <FaClock className="text-xl text-custom-pink sm:text-2xl" />
                </span>
                <span className="text-lg font-bold text-white sm:text-xl">Subathon</span>
              </div>
              <p className="mb-4 text-sm text-gray-300 sm:mb-6 sm:text-base">
                Subathon style timer interacting to buys and sells
              </p>
              <Link
                to="/configure/subathon"
                className="btn flex w-full items-center justify-center gap-2 rounded-lg bg-custom-pink text-sm
                  font-semibold text-white sm:text-base"
              >
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="px-4 py-12 pb-20 sm:py-16 sm:pb-24 md:py-20 md:pb-32">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 text-center sm:mb-12">
            <h2 className="mb-2 text-2xl font-bold text-white sm:text-3xl md:text-4xl">Why Choose streamdotfun?</h2>
            <p className="mx-auto max-w-2xl text-sm text-gray-300 sm:text-base md:text-lg">
              Built specifically for pump.fun content creators
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-6 sm:gap-8 md:grid md:grid-cols-3 md:gap-8">
            <div className="flex flex-col items-center text-center">
              <span className="mb-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mb-4 sm:p-4">
                <svg
                  className="h-6 w-6 text-custom-pink sm:h-8 sm:w-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </span>
              <h3 className="mb-2 text-base font-bold text-white sm:text-lg">Real-time Updates</h3>
              <p className="text-sm text-config-help-text sm:text-base">
                All widgets update in real-time, keeping your audience engaged with live data
              </p>
            </div>
            <div className="flex flex-col items-center text-center">
              <span className="mb-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mb-4 sm:p-4">
                <FiLink className="h-6 w-6 text-custom-pink sm:h-8 sm:w-8" />
              </span>
              <h3 className="mb-2 text-base font-bold text-white sm:text-lg">Easy Integration</h3>
              <p className="text-sm text-config-help-text sm:text-base">
                Simple URL-based widgets that work with any streaming software
              </p>
            </div>
            <div className="flex flex-col items-center text-center">
              <span className="mb-3 flex items-center justify-center rounded-full bg-custom-pink/20 p-3 sm:mb-4 sm:p-4">
                <TbPill className="h-6 w-6 text-custom-pink sm:h-8 sm:w-8" />
              </span>
              <h3 className="mb-2 text-base font-bold text-white sm:text-lg">pump.fun Native</h3>
              <p className="text-sm text-config-help-text sm:text-base">
                Built for the pump.fun ecosystem with ease of use in mind
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Video Section (split: text left, video right) */}
      <section className="px-4 py-8 pb-[400px] sm:py-12">
        <div className="mx-auto w-full max-w-6xl">
          {/* Coming Soon badge centered above both columns */}
          <div className="mb-8 flex w-full justify-center">
            <div
              className="flex items-center gap-2 rounded-full border border-custom-pink bg-black/60 px-4 py-1 shadow-sm"
              style={{ boxShadow: "0 0 0 2px rgba(255,0,128,0.08)" }}
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-custom-pink"></span>
              <span className="text-xs font-medium uppercase tracking-wider text-custom-pink">Coming Soon</span>
            </div>
          </div>
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:gap-12">
            {/* Text Left */}
            <div className="mb-8 flex flex-1 flex-col items-start justify-center md:mb-0">
              <div className="mb-8 max-w-md">
                <span className="text-lg font-semibold text-gray-200">
                  A new era for creators: more control, more insight, more style.
                </span>
              </div>
              <ul className="mb-6 list-none space-y-3">
                <li
                  className="relative text-lg font-semibold text-gray-200 before:mr-3 before:align-middle
                    before:text-2xl before:text-custom-pink before:content-['•']"
                >
                  Creators Dashboard
                </li>
                <li
                  className="relative text-lg font-semibold text-gray-200 before:mr-3 before:align-middle
                    before:text-2xl before:text-custom-pink before:content-['•']"
                >
                  Stream performance trackers
                </li>
                <li
                  className="relative text-lg font-semibold text-gray-200 before:mr-3 before:align-middle
                    before:text-2xl before:text-custom-pink before:content-['•']"
                >
                  Savable widget presets
                </li>
                <li
                  className="relative text-lg font-semibold text-gray-200 before:mr-3 before:align-middle
                    before:text-2xl before:text-custom-pink before:content-['•']"
                >
                  Fully customisable widget looks
                </li>
              </ul>
            </div>
            {/* Video Right */}
            <div className="flex flex-1 flex-col items-center justify-center">
              <video
                className="h-auto w-full rounded-lg object-cover shadow-lg"
                autoPlay
                muted
                loop
                playsInline
                controls={false}
                onError={(e) => console.error("Video error:", e)}
                onLoadedData={() => console.log("Video loaded successfully")}
                style={{ pointerEvents: "none", display: "block", maxWidth: "100%" }}
              >
                <source src="/videos/stream_demo.mp4" type="video/mp4" />
                <source src="/videos/stream_demo.mov" type="video/quicktime" />
                Your browser does not support the video tag.
              </video>
            </div>
          </div>
        </div>
      </section>
      <div className="min-h-[100px]"></div>

      {/* Footer */}
      <footer className="border-t border-config-form-border px-4 py-6 sm:py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 md:flex-row md:gap-0">
          <div className="flex items-center">
            <img
              src="/images/logo_white.png"
              alt="streamdotfun small logo"
              className="mr-2 h-3 w-auto opacity-65 sm:h-4"
            />
            <span className="text-sm text-config-help-text sm:text-base">© 2024 streamdotfun</span>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href="https://streamdotfun.gitbook.io/streamdotfun"
              target="_blank"
              rel="noopener noreferrer"
              className="text-config-help-text transition-colors hover:text-custom-pink"
            >
              Documentation
            </a>
            <a
              href="https://t.me/streamdotfun_entry"
              target="_blank"
              rel="noopener noreferrer"
              className="text-config-help-text transition-colors hover:text-custom-pink"
            >
              {" "}
              <svg className="inline h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M9.036 15.956l-.398 4.02c.57 0 .818-.244 1.117-.537l2.68-2.557 5.557 4.07c1.018.561 1.744.266 2.004-.942l3.632-17.013c.331-1.527-.553-2.123-1.548-1.752l-21.1 8.13c-1.44.561-1.422 1.366-.246 1.729l5.397 1.687 12.53-7.9c.59-.401 1.127-.178.685.223z" />
              </svg>
            </a>
            <a
              href="https://x.com/streamdotfun"
              target="_blank"
              rel="noopener noreferrer"
              className="text-config-help-text transition-colors hover:text-custom-pink"
            >
              {" "}
              <svg className="inline h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

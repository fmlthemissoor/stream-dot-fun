import { Link } from "react-router-dom";
import { FaRocket, FaChartLine, FaComments, FaHeart, FaFire, FaClock, FaArrowRight } from "react-icons/fa";

export const Home = () => {
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative py-20 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <img
            src="/images/logo_wide.png"
            alt="streamdotfun logo"
            className="mx-auto mb-8 w-full max-w-xl h-auto"
            style={{ imageRendering: 'pixelated' }}
          />
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4 leading-tight">
            Interactive Widgets for <span className="text-custom-pink">pump.fun</span> Streams
          </h2>
          <p className="text-lg md:text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
            Create engaging, real-time widgets for your pump.fun streams. Show live market data, handle donations, and interact with your audience like never before.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/configure/buy-bot"
              className="btn btn-primary btn-lg px-8 bg-custom-pink border-custom-pink hover:bg-pink-600"
            >
              Get Started
            </Link>
            <a
              href="https://streamdotfun.gitbook.io/streamdotfun"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-lg px-8 border-custom-pink text-custom-pink hover:bg-custom-pink hover:text-white"
            >
              View Documentation
            </a>
          </div>
        </div>
      </section>

      {/* Widget Showcase Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Available Widgets</h2>
            <p className="text-md md:text-lg text-gray-300 max-w-2xl mx-auto">
              Choose from our collection of interactive widgets designed for pump.fun streamers
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            {/* Buy Bot */}
            <div className="rounded-2xl border border-white/20 bg-black p-8 flex flex-col shadow-lg min-h-[240px]">
              <div className="flex items-center mb-6">
                <span className="bg-custom-pink/20 rounded-full p-4 mr-4 flex items-center justify-center">
                  <FaRocket className="text-custom-pink text-2xl" />
                </span>
                <span className="text-xl font-bold text-white">Buy Bot</span>
              </div>
              <p className="text-gray-300 mb-6">Real-time buy alerts with customizable tiers and animations</p>
              <Link to="/configure/buy-bot" className="btn bg-custom-pink text-white font-semibold w-full flex items-center justify-center gap-2 text-base rounded-lg">
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Market Cap */}
            <div className="rounded-2xl border border-white/20 bg-black p-8 flex flex-col shadow-lg min-h-[240px]">
              <div className="flex items-center mb-6">
                <span className="bg-custom-pink/20 rounded-full p-4 mr-4 flex items-center justify-center">
                  <FaChartLine className="text-custom-pink text-2xl" />
                </span>
                <span className="text-xl font-bold text-white">Market Cap</span>
              </div>
              <p className="text-gray-300 mb-6">Live market cap display with price tracking</p>
              <Link to="/configure/market-cap" className="btn bg-custom-pink text-white font-semibold w-full flex items-center justify-center gap-2 text-base rounded-lg">
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Chat Widget */}
            <div className="rounded-2xl border border-white/20 bg-black p-8 flex flex-col shadow-lg min-h-[240px]">
              <div className="flex items-center mb-6">
                <span className="bg-custom-pink/20 rounded-full p-4 mr-4 flex items-center justify-center">
                  <FaComments className="text-custom-pink text-2xl" />
                </span>
                <span className="text-xl font-bold text-white">Chat Widget</span>
              </div>
              <p className="text-gray-300 mb-6">Real-time chat integration for your stream</p>
              <Link to="/configure/chat" className="btn bg-custom-pink text-white font-semibold w-full flex items-center justify-center gap-2 text-base rounded-lg">
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Donations */}
            <div className="rounded-2xl border border-white/20 bg-black p-8 flex flex-col shadow-lg min-h-[240px]">
              <div className="flex items-center mb-6">
                <span className="bg-custom-pink/20 rounded-full p-4 mr-4 flex items-center justify-center">
                  <FaHeart className="text-custom-pink text-2xl" />
                </span>
                <span className="text-xl font-bold text-white">Donations</span>
              </div>
              <p className="text-gray-300 mb-6">Cryptocurrency donation system with alerts</p>
              <Link to="/configure/donations" className="btn bg-custom-pink text-white font-semibold w-full flex items-center justify-center gap-2 text-base rounded-lg">
                Configure Widget <FaArrowRight className="ml-1" />
              </Link>
            </div>
            {/* Burn Goals (Coming Soon) */}
            <div className="rounded-2xl border border-white/20 bg-black p-8 flex flex-col shadow-lg min-h-[240px] opacity-60">
              <div className="flex items-center mb-6">
                <span className="bg-custom-pink/20 rounded-full p-4 mr-4 flex items-center justify-center">
                  <FaFire className="text-custom-pink text-2xl" />
                </span>
                <span className="text-xl font-bold text-white">Burn Goals</span>
              </div>
              <p className="text-gray-300 mb-6">Token burn progress tracking</p>
              <span className="btn btn-disabled w-full flex items-center justify-center gap-2 text-base rounded-lg">Coming Soon</span>
            </div>
            {/* Subathon (Coming Soon) */}
            <div className="rounded-2xl border border-white/20 bg-black p-8 flex flex-col shadow-lg min-h-[240px] opacity-60">
              <div className="flex items-center mb-6">
                <span className="bg-custom-pink/20 rounded-full p-4 mr-4 flex items-center justify-center">
                  <FaClock className="text-custom-pink text-2xl" />
                </span>
                <span className="text-xl font-bold text-white">Subathon</span>
              </div>
              <p className="text-gray-300 mb-6">Subathon timer and goal tracking</p>
              <span className="btn btn-disabled w-full flex items-center justify-center gap-2 text-base rounded-lg">Coming Soon</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">Why Choose stream.fun?</h2>
            <p className="text-md md:text-lg text-gray-300 max-w-2xl mx-auto">
              Built specifically for pump.fun content creators
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex flex-col items-center text-center">
              <span className="bg-custom-pink/20 rounded-full p-4 mb-4">
                <svg className="w-8 h-8 text-custom-pink" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              </span>
              <h3 className="text-lg font-bold text-white mb-2">Real-time Updates</h3>
              <p className="text-config-help-text">All widgets update in real-time, keeping your audience engaged with live data</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <span className="bg-custom-pink/20 rounded-full p-4 mb-4">
                <svg className="w-8 h-8 text-custom-pink" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v8a2 2 0 01-2 2H7a2 2 0 01-2-2V10a2 2 0 012-2h2" /></svg>
              </span>
              <h3 className="text-lg font-bold text-white mb-2">Easy Integration</h3>
              <p className="text-config-help-text">Simple URL-based widgets that work with any streaming software</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <span className="bg-custom-pink/20 rounded-full p-4 mb-4">
                <svg className="w-8 h-8 text-custom-pink" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" /></svg>
              </span>
              <h3 className="text-lg font-bold text-white mb-2">Solana Native</h3>
              <p className="text-config-help-text">Built for the Solana ecosystem with native blockchain integration</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-config-form-border">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between">
          <div className="flex items-center mb-4 md:mb-0">
            <img src="/images/logo_white.png" alt="streamdotfun small logo" className="h-6 w-auto mr-2" />
            <span className="text-config-placeholder-text">© 2024 stream.fun</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="https://streamdotfun.gitbook.io/streamdotfun" target="_blank" rel="noopener noreferrer" className="text-config-help-text hover:text-custom-pink transition-colors">Documentation</a>
            <a href="https://t.me/streamdotfun_entry" target="_blank" rel="noopener noreferrer" className="text-config-help-text hover:text-custom-pink transition-colors"> <svg className="inline w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M9.036 15.956l-.398 4.02c.57 0 .818-.244 1.117-.537l2.68-2.557 5.557 4.07c1.018.561 1.744.266 2.004-.942l3.632-17.013c.331-1.527-.553-2.123-1.548-1.752l-21.1 8.13c-1.44.561-1.422 1.366-.246 1.729l5.397 1.687 12.53-7.9c.59-.401 1.127-.178.685.223z"/></svg></a>
            <a href="https://x.com/streamdotfun" target="_blank" rel="noopener noreferrer" className="text-config-help-text hover:text-custom-pink transition-colors"> <svg className="inline w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M20.893 7.924c.014.2.014.401.014.602 0 6.125-4.662 13.188-13.188 13.188-2.624 0-5.066-.769-7.125-2.087.363.043.712.072 1.09.072 2.18 0 4.188-.742 5.785-1.988-2.037-.043-3.762-1.379-4.357-3.223.283.043.566.072.864.072.401 0 .813-.057 1.19-.158-2.13-.428-3.732-2.307-3.732-4.563v-.057c.625.346 1.342.555 2.104.584-1.246-.832-2.06-2.25-2.06-3.857 0-.852.229-1.646.625-2.33 2.283 2.803 5.7 4.646 9.545 4.84-.072-.346-.115-.704-.115-1.062 0-2.594 2.104-4.698 4.698-4.698 1.354 0 2.58.572 3.438 1.49 1.072-.215 2.09-.602 2.998-1.146-.346 1.072-1.072 1.979-2.037 2.55 0-.029 0-.057.014-.086.572-.115 1.117-.215 1.623-.43z"/></svg></a>
          </div>
        </div>
      </footer>
    </div>
  );
}; 
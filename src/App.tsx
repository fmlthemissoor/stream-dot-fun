import { useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import "./App.css";
import { setAuth0TokenGetter } from "./api/client";
import { Auth0ProviderWithNavigate } from "./auth/Auth0ProviderWithNavigate";
import { SolanaWalletProvider } from "./components/wallet/SolanaWalletProvider";
import { WithNavbar } from "./components/WithNavbar";
import { WithConfigureLayout } from "./components/WithConfigureLayout";
import { WithPulsatingSpheres } from "./components/WithPulsatingSpheres";
import { useWidgetBackground } from "./hooks/useWidgetBackground";
import { BurnGoals } from "./pages/configure/BurnGoals";
import { Explore } from "./pages/Explore";
import { Chat } from "./pages/configure/Chat";
import { ConfigureDonateMe } from "./pages/configure/ConfigureDonateMe";
import { MarketCap } from "./pages/configure/MarketCap";
import { Subathon } from "./pages/configure/Subathon";
import { DonateMe } from "./pages/DonateMe";
import { Home } from "./pages/Home";
import { BuyBot } from "./pages/configure/BuyBot";
import { BuyBotPreview } from "./pages/widgets/BuyBotPreview";
import { BuyBotWidget } from "./pages/widgets/BuyBotWidget";
import { ChatWidget } from "./pages/widgets/ChatWidget";
import { MarketCapWidget } from "./pages/widgets/MarketCapWidget";

const AppContent = () => {
  useWidgetBackground();
  const { getAccessTokenSilently, isAuthenticated } = useAuth0();

  // Set up Auth0 token getter for API client
  useEffect(() => {
    setAuth0TokenGetter(async () => {
      if (!isAuthenticated) return undefined;
      try {
        return await getAccessTokenSilently();
      } catch (error) {
        console.error("Failed to get Auth0 token:", error);
        return undefined;
      }
    });
  }, [getAccessTokenSilently, isAuthenticated]);

  return (
    <Routes>
      <Route element={<WithPulsatingSpheres />}>
        <Route element={<WithNavbar />}>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
        </Route>

        <Route element={<WithConfigureLayout />}>
          <Route path="/configure/buy-bot" element={<BuyBot />} />
          <Route path="/configure/market-cap" element={<MarketCap />} />
          <Route path="/configure/chat" element={<Chat />} />
          <Route path="/configure/burn" element={<BurnGoals />} />
          <Route path="/configure/subathon" element={<Subathon />} />
          <Route path="/configure/donations" element={<ConfigureDonateMe />} />
          <Route path="/donate-me" element={<DonateMe />} />
          <Route path="/donate-me/:linkName" element={<DonateMe />} />
        </Route>
      </Route>

      {/* Widget routes - these will have transparent HTML background */}
      <Route path="/widget/buy-bot" element={<BuyBotWidget />} />
      <Route path="/widget/buy-bot-preview" element={<BuyBotPreview />} />
      <Route path="/widget/market-cap" element={<MarketCapWidget />} />
      <Route path="/widget/chat" element={<ChatWidget />} />
      {/* <Route path="/widget/burn-goals" element={<div className="bg-orange-200 p-4">Widget Burn Goals</div>} /> */}
      {/* <Route path="/widget/subathon" element={<div className="bg-blue-200 p-4">Widget Subathon</div>} /> */}
      {/* <Route path="/widget/donation" element={<DonationWidget />} /> */}
    </Routes>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <Auth0ProviderWithNavigate>
        <SolanaWalletProvider>
          <AppContent />
        </SolanaWalletProvider>
      </Auth0ProviderWithNavigate>
    </BrowserRouter>
  );
};

export default App;

import { BrowserRouter, Route, Routes } from "react-router-dom";

import "./App.css";
import { BetaAuthWall } from "./components/auth/BetaAuthWall";
import { SolanaWalletProvider } from "./components/wallet/SolanaWalletProvider";
import { WithNavbar } from "./components/WithNavbar";
import { WithConfigureLayout } from "./components/WithConfigureLayout";
import { WithPulsatingSpheres } from "./components/WithPulsatingSpheres";
import { useWidgetBackground } from "./hooks/useWidgetBackground";
// import { BurnGoals } from "./pages/configure/BurnGoals";
import { Chat } from "./pages/configure/Chat";
import { ConfigureDonateMe } from "./pages/configure/ConfigureDonateMe";
import { MarketCap } from "./pages/configure/MarketCap";
// import { Subathon } from "./pages/configure/Subathon";
import { DonateMe } from "./pages/DonateMe";
import { Home } from "./pages/Home";
import { BuyBot } from "./pages/configure/BuyBot";
import { BuyBotPreview } from "./pages/widgets/BuyBotPreview";
import { BuyBotWidget } from "./pages/widgets/BuyBotWidget";
import { ChatWidget } from "./pages/widgets/ChatWidget";
import { MarketCapWidget } from "./pages/widgets/MarketCapWidget";

const AppContent = () => {
  useWidgetBackground();

  return (
    <Routes>
      <Route element={<WithPulsatingSpheres />}>
        <Route element={<WithNavbar />}>
          <Route path="/" element={<Home />} />
        </Route>

        <Route element={<WithConfigureLayout />}>
          <Route path="/configure/buy-bot" element={<BuyBot />} />
          <Route path="/configure/market-cap" element={<MarketCap />} />
          <Route path="/configure/chat" element={<Chat />} />
          <Route path="/configure/donations" element={<ConfigureDonateMe />} />
          {/* <Route path="/configure/burn-goals" element={<BurnGoals />} /> */}
          {/* <Route path="/configure/subathon" element={<Subathon />} /> */}
          <Route
            path="/configure/donations"
            element={
              <BetaAuthWall>
                <ConfigureDonateMe />
              </BetaAuthWall>
            }
          />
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
      <SolanaWalletProvider>
        <AppContent />
      </SolanaWalletProvider>
    </BrowserRouter>
  );
};

export default App;

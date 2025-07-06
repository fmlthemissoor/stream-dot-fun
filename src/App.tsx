import { BrowserRouter, Route, Routes } from "react-router-dom";

import "./App.css";
import { SolanaWalletProvider } from "./components/wallet/SolanaWalletProvider";
import { WithNavbar } from "./components/WithNavbar";
import { WithPulsatingSpheres } from "./components/WithPulsatingSpheres";
import { BurnGoals } from "./pages/configure/BurnGoals";
import { Chat } from "./pages/configure/Chat";
import { DonateMe } from "./pages/configure/DonateMe";
import { MarketCap } from "./pages/configure/MarketCap";
import { Subathon } from "./pages/configure/Subathon";
import { Landing } from "./pages/Landing";
import { BuyBotPreview } from "./pages/widgets/BuyBotPreview";
import { BuyBotWidget } from "./pages/widgets/BuyBotWidget";
import { ChatWidget } from "./pages/widgets/ChatWidget";
import { DonationWidget } from "./pages/widgets/DonationWidget";
import { MarketCapWidget } from "./pages/widgets/MarketCapWidget";

const App = () => {
  return (
    <BrowserRouter>
      <SolanaWalletProvider>
        <Routes>
          <Route element={<WithPulsatingSpheres />}>
            <Route element={<WithNavbar />}>
              <Route path="/" element={<Landing />} />
              <Route path="/configure/market-cap" element={<MarketCap />} />
              <Route path="/configure/chat" element={<Chat />} />
              <Route path="/configure/burn-goals" element={<BurnGoals />} />
              <Route path="/configure/subathon" element={<Subathon />} />
              <Route path="/donate-me" element={<DonateMe />} />
            </Route>
          </Route>

          <Route path="/widget/buy-bot" element={<BuyBotWidget />} />
          <Route path="/widget/buy-bot-preview" element={<BuyBotPreview />} />
          <Route path="/widget/market-cap" element={<MarketCapWidget />} />
          <Route path="/widget/chat" element={<ChatWidget />} />
          <Route path="/widget/burn-goals" element={<div className="bg-orange-200 p-4">Widget Burn Goals</div>} />
          <Route path="/widget/subathon" element={<div className="bg-blue-200 p-4">Widget Subathon</div>} />
          <Route path="/widget/donation" element={<DonationWidget />} />
        </Routes>
      </SolanaWalletProvider>
    </BrowserRouter>
  );
};

export default App;

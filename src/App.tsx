import { BrowserRouter, Route, Routes } from "react-router-dom";

import "./App.css";
import { WithNavbar } from "./components/WithNavbar";
import { WithPulsatingSpheres } from "./components/WithPulsatingSpheres";
import { BuyBot } from "./pages/configure/BuyBot";
import { DonateMe } from "./pages/configure/DonateMe";
import { MarketCap } from "./pages/configure/MarketCap";
import { Subathon } from "./pages/configure/Subathon";
import { Landing } from "./pages/Landing";
import { BuyBotPreview } from "./pages/widgets/BuyBotPreview";
import { BuyBotWidget } from "./pages/widgets/BuyBotWidget";

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<WithPulsatingSpheres />}>
          <Route element={<WithNavbar />}>
            <Route path="/" element={<Landing />} />
            <Route path="/configure/buy-bot" element={<BuyBot />} />
            <Route path="/configure/market-cap" element={<MarketCap />} />
            <Route path="/configure/subathon" element={<Subathon />} />
            <Route path="/configure/donate-me" element={<DonateMe />} />
          </Route>
        </Route>

        <Route path="/widget/buy-bot" element={<BuyBotWidget />} />
        <Route path="/widget/buy-bot-preview" element={<BuyBotPreview />} />
        <Route path="/widget/market-cap" element={<div className="bg-orange-200 p-4">Widget Market Cap</div>} />
        <Route path="/widget/subathon" element={<div className="bg-blue-200 p-4">Widget Subathon</div>} />
        <Route path="/widget/donate-me" element={<div className="bg-green-200 p-4">Widget Donate Me</div>} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;

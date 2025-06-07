import { BrowserRouter, Route, Routes } from "react-router-dom";

import "./App.css";
import { BuyBot } from "./pages/configure/BuyBot";
import { MarketCap } from "./pages/configure/MarketCap";
import { Landing } from "./pages/Landing";
import { BuyBotPreview } from "./pages/widgets/BuyBotPreview";

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />

        <Route path="/configure/market-cap" element={<MarketCap />} />
        <Route path="/configure/buy-bot" element={<BuyBot />} />

        <Route path="/widget/buy-bot-preview" element={<BuyBotPreview />} />
        <Route path="/widget/buy-bot" element={<div className="bg-pink-200 p-4">Widget Buy Bot</div>} />
        <Route path="/widget/market-cap" element={<div className="bg-orange-200 p-4">Widget Market Cap</div>} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;

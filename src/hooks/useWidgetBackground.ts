import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export const useWidgetBackground = () => {
  const location = useLocation();

  useEffect(() => {
    const isWidgetRoute = location.pathname.startsWith("/widget/");
    const htmlElement = document.documentElement;

    if (isWidgetRoute) {
      // Store the current background to restore later
      const originalBackground = htmlElement.style.background || "";
      htmlElement.style.background = "transparent";

      // Cleanup function to restore original background
      return () => {
        htmlElement.style.background = originalBackground;
      };
    }
  }, [location.pathname]);
};

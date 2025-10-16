/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        "custom-pink": "#af1f5a",
        "config-form-bg": "rgba(0, 0, 0, 0.1)",
        "config-form-border": "rgba(100, 100, 100, 0.7)",
        "config-input-bg": "rgba(0, 0, 0, 0.1)",
        "config-input-border": "rgba(120, 120, 120, 0.8)",
        "config-url-section-bg": "rgba(0, 0, 0, 0.1)",
        "config-placeholder-text": "rgba(255, 255, 255, 0.5)",
        "config-help-text": "rgba(255, 255, 255, 0.8)",
      },
      keyframes: {
        "pulse-custom": {
          "0%": { transform: "scale(0.85)", opacity: "0.35" },
          "100%": { transform: "scale(1.1)", opacity: "0.6" },
        },
        "slide-in-right": {
          "0%": { transform: "translateX(100%)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
      },
      animation: {
        "pulse-custom": "pulse-custom 5s infinite alternate",
        "slide-in-right": "slide-in-right 0.3s ease-out",
      },
    },
  },
  plugins: [require("daisyui")],
};

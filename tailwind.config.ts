import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f5f7ff",
          100: "#e9edff",
          200: "#d1d9ff",
          300: "#aebaff",
          400: "#8493f8",
          500: "#6470ec",
          600: "#4d55d8",
          700: "#3f45b4",
          800: "#35398f",
          900: "#2f3272",
          950: "#1b1d46",
        },
        surface: "#f7f8fc",
        card: "#ffffff",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(16,24,40,.04), 0 12px 32px -16px rgba(16,24,40,.18)",
        lift: "0 18px 50px -24px rgba(49,46,129,.45)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-up": "fade-up .45s ease-out both",
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
  plugins: [],
};

export default config;

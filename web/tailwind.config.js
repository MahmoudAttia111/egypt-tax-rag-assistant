/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#142B4A",
          50: "#EEF3F9",
          100: "#D5E1F0",
          600: "#1D3B64",
          700: "#142B4A",
          800: "#0F2139",
          900: "#091526",
        },
        royal: {
          DEFAULT: "#2563EB",
          50: "#EFF6FF",
          100: "#DBEAFE",
          500: "#3B82F6",
          600: "#2563EB",
          700: "#1D4ED8",
        },
        tealaccent: {
          DEFAULT: "#14B8A6",
          50: "#F0FDFA",
          100: "#CCFBF1",
          500: "#14B8A6",
          600: "#0D9488",
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Cairo"', '"IBM Plex Sans Arabic"', "sans-serif"],
        arabic: ['"Cairo"', '"IBM Plex Sans Arabic"', "sans-serif"],
      },
    },
  },
  plugins: [],
};

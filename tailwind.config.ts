import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        raccoon: {
          50: "#f0f9f4",
          100: "#dcf0e4",
          200: "#bbe1cc",
          300: "#8bcaac",
          400: "#55aa83",
          500: "#338f65",
          600: "#247351",
          700: "#1d5c41",
          800: "#194a35",
          900: "#153d2c",
          950: "#0b2219",
        },
      },
    },
  },
  plugins: [],
};
export default config;

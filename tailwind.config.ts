import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: { colors: { ink: "#090a0f", panel: "#10121a", line: "#222532", muted: "#85899b", violet: "#8b7cff", cyan: "#5bd6d0" }, fontFamily: { sans: ["Arial", "sans-serif"] } } },
  plugins: []
};
export default config;
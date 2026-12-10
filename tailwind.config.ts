import type { Config } from "tailwindcss";
const config: Config = { content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { brand: { 50: "#eff6ff", 100: "#dbeafe", 500: "#2878e8", 600: "#1766d2", 700: "#164fa8", 900: "#102b55" } }, boxShadow: { soft: "0 14px 45px rgba(20,75,145,.09)" } } }, plugins: [] };
export default config;

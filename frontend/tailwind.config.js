/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: "#080b12",
        cardBg: "rgba(15, 20, 35, 0.85)",
        borderSubtle: "rgba(255, 255, 255, 0.08)",
        cyanAccent: "#38bdf8",
        greenAccent: "#34d399",
        purpleAccent: "#a78bfa",
        amberAccent: "#f59e0b",
      }
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "dark-purple": {
          100: "#191526",
          200: "#302941",
          300: "#4E3E69",
        },
        "accent-text": "#DED0F6",
        "accent-color": "#342B49",
        "search-blue": "#A8E5E0",
      },
      fontFamily: {
        roboto: ["var(--font-roboto)", "sans-serif"],
        ropaSans: ["var(--font-ropa-sans)", "sans-serif"],
      },
    },
  },
  plugins: [],
};

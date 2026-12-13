import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Customer site, from the logo badge (maroon #82021B, cream #FDF4E3). The admin panel stays indigo.
        brand: {
          50: "#fdf3f4",
          100: "#fbe5e8",
          200: "#f5c7ce",
          300: "#ec9ba7",
          400: "#dd5f74",
          500: "#c4304a",
          600: "#a3122d",
          700: "#82021b",
          800: "#6b0317",
          900: "#4f0412",
        },
        cream: {
          50: "#fffbf5",
          100: "#fdf4e3",
          200: "#f9e7c8",
          300: "#f3d39d",
        },
      },
    },
  },
  plugins: [],
};

export default config;

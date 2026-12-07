import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        app: {
          bg: "#FAFAFA",
          surface: "#FFFFFF",
          text: "#0A0D14",
          muted: "#646B7A",
          border: "#E6E8EC",
          hover: "#F4F5F7",
          sidebar: "#F4F5F7",
          accent: "#0A0D14",
          accentHover: "#1E2433",
        },
        niral: {
          ink: "#0A0D14",
          rail: "#F4F5F7",
          cobalt: "#1246A8",
          teal: "#0D9488",
          amber: "#D97706",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "#3659C9",
          foreground: "#ffffff",
          50: "#F0F4FE",
          100: "#E2EAFA",
          200: "#C7D6F5",
          300: "#9EB9ED",
          400: "#6E93E3",
          500: "#4971D5",
          600: "#3659C9",
          700: "#2B47A1",
          800: "#243A80",
          900: "#203168",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "'Inter'", "-apple-system", "BlinkMacSystemFont", "'Segoe UI'", "Roboto", "sans-serif"],
        brand: ["var(--font-jakarta)", "'Plus Jakarta Sans'", "'Inter'", "sans-serif"],
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      },
      backdropBlur: {
        xs: "2px",
      },
      borderRadius: {
        lg: "0.5rem",
        md: "0.375rem",
        sm: "0.25rem",
      },
    },
  },
  plugins: [],
};

export default config;


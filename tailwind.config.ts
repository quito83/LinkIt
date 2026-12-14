import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "warm-cream": "#FDF8F5",
        "soft-coral": "#FF7E67",
        "coral-lip": "#E66B56",
        "coral-tint": "#FFEDE9",
        "mint-green": "#68C3A3",
        "mint-lip": "#44A082",
        "mint-tint": "#BBFFE3",
        "mint-pastel": "#E3F5EE",
        "butter-yellow": "#FFD166",
        "yellow-lip": "#CFA53F",
        "yellow-tint": "#FFEFD3",
        "ocean-blue": "#BCE0FD",
        "sage-green": "#D4E4BC",
        "warm-sand": "#F3E5D0",
        ink: "#32302E",
        "ink-muted": "#605E5C",
        "surface-card": "#FFFFFF",
        "surface-subtle": "#F5F0ED",
        "border-soft": "#E6E2DF",
        "terracotta-tint": "#FCEAE8",
        terracotta: "#E65C4F",
        "terracotta-ink": "#A32D22",
        "light-primary": "#C5533F",
        "light-on-primary": "#060606",
        "light-secondary": "#248669",
        "light-on-secondary": "#060606",
        "light-tertiary": "#785A00",
        "light-on-tertiary": "#FFFFFF",
        "light-surface": "#FDF8F5",
        "light-on-surface": "#32302E",
        "light-outline": "#797674",
        "light-outline-variant": "#E6E2DF",
      },
      borderRadius: {
        sm: "8px",
        DEFAULT: "16px",
        md: "16px",
        lg: "20px",
        xl: "24px",
        full: "9999px",
      },
      spacing: {
        "gutter-xs": "4px",
        "gutter-sm": "8px",
        "gutter-md": "16px",
        "gutter-lg": "24px",
        "gutter-xl": "32px",
        "page-margin": "16px",
      },
      fontFamily: {
        display: ["var(--font-boogaloo)", '"Boogaloo"', "sans-serif"],
        headline: ["var(--font-boogaloo)", '"Boogaloo"', "sans-serif"],
        title: ["var(--font-capriola)", '"Capriola"', "sans-serif"],
        label: ["var(--font-capriola)", '"Capriola"', "sans-serif"],
        body: ["var(--font-capriola)", '"Capriola"', "sans-serif"],
        mono: ["var(--font-space-mono)", '"Space Mono"', "monospace"],
      },
      fontSize: {
        "display-lg": [
          "36px",
          { lineHeight: "42px", letterSpacing: "-0.25px", fontWeight: "400" },
        ],
        "display-lg-mobile": [
          "28px",
          { lineHeight: "34px", letterSpacing: "-0.25px", fontWeight: "400" },
        ],
        "headline-md": [
          "24px",
          { lineHeight: "28px", letterSpacing: "0px", fontWeight: "400" },
        ],
        "title-lg": [
          "18px",
          { lineHeight: "24px", letterSpacing: "0px", fontWeight: "400" },
        ],
        "title-sm": [
          "15px",
          { lineHeight: "20px", letterSpacing: "0px", fontWeight: "400" },
        ],
        "label-lg": [
          "14px",
          { lineHeight: "18px", letterSpacing: "0.1px", fontWeight: "400" },
        ],
        "label-sm": [
          "12px",
          { lineHeight: "16px", letterSpacing: "0.2px", fontWeight: "400" },
        ],
        "body-sm": [
          "13px",
          { lineHeight: "18px", letterSpacing: "0px", fontWeight: "400" },
        ],
        "mono-sm": [
          "12px",
          { lineHeight: "16px", letterSpacing: "0px", fontWeight: "700" },
        ],
      },
      boxShadow: {
        pill: "0 10px 28px rgba(50, 48, 46, 0.09)",
        card: "0 12px 32px rgba(50, 48, 46, 0.08)",
        avatar: "0 4px 10px rgba(50, 48, 46, 0.1)",
      },
      transitionDuration: {
        "button-press": "120ms",
        "pin-pop": "240ms",
      },
      transitionDelay: {
        "button-press": "0ms",
        "pin-pop": "0ms",
      },
      transitionTimingFunction: {
        "button-press": "ease-out",
        "pin-pop": "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;

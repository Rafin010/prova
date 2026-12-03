import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#3B3BBF",
        "primary-hover": "#3232A3",
        ink: "#17171C",
        body: "#44454E",
        muted: "#6B6C77",
        line: "#E6E6EE",
        surface: "#FFFFFF",
        canvas: "#F6F6F9",
        inset: "#FBFBFD",
        success: "#1F9D66",
        warning: "#D9930D",
        danger: "#D64545",
        info: "#2F6FED",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 8px 30px rgba(23, 23, 28, 0.06)",
      },
      borderRadius: {
        card: "16px",
        control: "12px",
      },
      maxWidth: {
        content: "1200px",
      },
    },
  },
  plugins: [],
} satisfies Config;

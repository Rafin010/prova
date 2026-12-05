import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#1877F2",
        "primary-hover": "#166FE5",
        "primary-dark": "#1464CC",
        "primary-soft": "#E7F0FE",
        ink: "#050505",
        body: "#1C1E21",
        muted: "#65676B",
        line: "#E4E6EB",
        surface: "#FFFFFF",
        canvas: "#F0F2F5",
        inset: "#F7F8FA",
        success: "#42B72A",
        warning: "#D9930D",
        danger: "#D64545",
        info: "#1877F2",
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 2px 12px rgba(0, 0, 0, 0.06)",
      },
      borderRadius: {
        card: "12px",
        control: "10px",
      },
      maxWidth: {
        content: "1200px",
      },
    },
  },
  plugins: [],
} satisfies Config;

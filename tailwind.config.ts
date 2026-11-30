import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Text colours keep at least 4.5:1 contrast on white and on the page background.
        ink: { DEFAULT: "#0e1b33", soft: "#2f3b55", mute: "#4d5972" },
        line: "#dde3ee",
        edge: "#b9c3d6",
        paper: "#f5f7fa",
        navy: { DEFAULT: "#0e1b33", soft: "#1b2b4a" },
        brand: { DEFAULT: "#1d57c4", dark: "#153f91", soft: "#ebf1fc", ring: "#a9c4f2" },
        ok: { DEFAULT: "#146c41", soft: "#e6f4ec" },
        warn: { DEFAULT: "#7f4a00", soft: "#fdf3df" },
        bad: { DEFAULT: "#a81c12", soft: "#fcebe9" },
      },
      // Larger than the usual defaults: many readers are elderly or reading in bright light.
      fontSize: {
        xs: ["0.875rem", { lineHeight: "1.25rem" }],
        sm: ["0.9375rem", { lineHeight: "1.45rem" }],
        base: ["1.0625rem", { lineHeight: "1.6rem" }],
      },
      fontFamily: {
        sans: [
          "system-ui", "-apple-system", "Segoe UI", "Roboto", "Noto Sans",
          "Noto Sans Telugu", "Noto Sans Devanagari", "Nirmala UI", "Helvetica Neue", "Arial", "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(14,27,51,.05), 0 2px 8px rgba(14,27,51,.04)",
        dock: "0 -4px 24px rgba(14,27,51,.08)",
      },
    },
  },
  plugins: [],
};
export default config;

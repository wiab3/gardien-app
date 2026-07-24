import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "#FAF8F3",
        surface: "#FFFFFF",
        encre: "#131F33",
        muted: "#5B6B82",
        zinc: "#E9EDF1",
        tampon: "#1E7A5A",
        alerte: "#C97A1B",
        danger: "#B3261E",
      },
    },
  },
  plugins: [],
} satisfies Config;

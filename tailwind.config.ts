import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        encre: "#131F33",
        zinc: "#E9EDF1",
        tampon: "#1E7A5A",
        alerte: "#C97A1B",
      },
    },
  },
  plugins: [],
} satisfies Config;

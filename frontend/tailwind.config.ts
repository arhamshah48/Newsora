import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        surface: v("surface"),
        raised: v("raised"),
        line: v("line"),
        ink: v("ink"),
        muted: v("muted"),
        faint: v("faint"),
        brand: v("brand"),
        accent: v("accent"),
        "on-accent": v("on-accent"),
        signal: v("signal"),
        breaking: v("breaking"),
        developing: v("developing"),
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      fontSize: { "2xs": ["0.6875rem", "1rem"] },
      keyframes: {
        ticker: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        pulseDot: { "0%,100%": { opacity: "1" }, "50%": { opacity: ".35" } },
        shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } },
        radarPing: { "0%": { transform: "scale(.6)", opacity: ".9" }, "80%,100%": { transform: "scale(2.4)", opacity: "0" } },
        riseIn: { "0%": { transform: "translateY(4px)", opacity: "0" }, "100%": { transform: "none", opacity: "1" } },
        flashIn: { "0%": { backgroundColor: "rgb(var(--accent) / .18)" }, "100%": { backgroundColor: "transparent" } },
        popIn: { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        sweep: { "0%": { transform: "rotate(0deg)" }, "100%": { transform: "rotate(360deg)" } },
      },
      animation: {
        ticker: "ticker var(--ticker-duration, 60s) linear infinite",
        pulseDot: "pulseDot 2s ease-in-out infinite",
        shimmer: "shimmer 1.4s linear infinite",
        radarPing: "radarPing 2.2s cubic-bezier(.2,.6,.3,1) infinite",
        riseIn: "riseIn .2s ease-out both",
        flashIn: "flashIn 2.4s ease-out both",
        popIn: "popIn .15s ease-out both",
        sweep: "sweep 1s cubic-bezier(.5,0,.3,1)",
      },
    },
  },
  plugins: [],
} satisfies Config;

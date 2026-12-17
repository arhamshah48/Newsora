/** Newsora brand constants: the single place for the name, tagline and colours used outside CSS. */
export const BRAND = {
  name: "Newsora",
  tagline: "A smarter way to stay informed.",
  description:
    "Newsora brings together trusted global news, breaking developments, trending topics and live incident alerts for the places you care about.",
  /** Public site address, used for absolute links in metadata and social previews. */
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://newsora-app.vercel.app",
  colors: {
    navy: "#101827",
    blue: "#2563EB",
    indigo: "#3730A3",
    teal: "#0F766E",
    white: "#FFFFFF",
    grey: "#94A3B8",
    lightBg: "#F8FAFC",
  },
} as const;

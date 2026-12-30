/**
 * The About page's own words. "About the developer" is only about Arham, and points to his own site for the rest: edit it here. Fields left null are hidden,
 * so leave a field null rather than writing placeholder text.
 */

export const MAKER = {
  name: "Arham Shah",
  initials: "AS",
  /** Path under /public to a photo, e.g. "/arham.jpg". null shows the initials instead. */
  photo: "/arham.webp" as string | null,
  headline: "Cybersecurity professional",
  basedIn: "Toronto" as string | null,
  /** Two-sentence introduction shown beside the photo. */
  intro:
    "Arham works in security, with post-graduate certificates in Cybersecurity Operations and Offensive Cybersecurity from York University. " +
    "His background spans software engineering, building a governance, risk and compliance (GRC) platform for a major bank, and years in a 24/7 corporate security control room.",
  /** Short labels on the badge. */
  focus: ["Security operations", "Offensive security", "Incident response"],
  /** Arham's own site, with his full background, experience and projects. */
  website: { label: "arhamshah48.github.io", href: "https://arhamshah48.github.io/" },
  links: [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/arham-m-shah" },
    { label: "GitHub", href: "https://github.com/arhamshah48" },
  ] as { label: string; href: string }[],
};

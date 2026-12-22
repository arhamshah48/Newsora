import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";
import Providers from "@/components/Providers";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import MobileNav from "@/components/layout/MobileNav";
import BreakingTicker from "@/components/news/BreakingTicker";
import { BRAND } from "@/lib/brand";
import { themeScript } from "@/lib/themes";
import { hexToTriplet } from "@/lib/siteConfig";
import { siteConfig } from "@/server/entitlements";
import { currentUser } from "@/server/auth";
import PublicShell from "@/components/layout/PublicShell";
import AfterHydration from "@/components/layout/AfterHydration";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
// Newsreader (editorial serif) for headlines and section titles; Inter for interface, the wordmark and figures.
const display = Newsreader({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["500", "600", "700"], style: ["normal"] });

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  applicationName: BRAND.name,
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  openGraph: { type: "website", siteName: BRAND.name, title: `${BRAND.name} — ${BRAND.tagline}`, description: BRAND.description, url: "/" },
  twitter: { card: "summary_large_image", title: `${BRAND.name} — ${BRAND.tagline}`, description: BRAND.description },
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "black-translucent" },
};

// The frame depends on whether the visitor is signed in, so every page renders per request.
export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
};


export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The middleware already keeps signed-out visitors on /signin and /about; this only picks the frame.
  const [user, site] = await Promise.all([currentUser(), siteConfig()]);
  const signedIn = !!user;
  const { look } = site;
  // The admin's highlight colour replaces the coral of every theme (logo marker, breaking strip, live markers).
  const highlight = look.highlight ? { "--signal": hexToTriplet(look.highlight), "--brand": hexToTriplet(look.highlight) } as React.CSSProperties : undefined;
  return (
    <html lang="en" data-theme={look.theme} className={`${sans.variable} ${display.variable}`} style={highlight} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript(look.theme, look.lockTheme) }} />
      </head>
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-1.5 focus:text-on-accent">
          Skip to content
        </a>
        <Providers signedIn={signedIn} site={site}>
          {!signedIn ? <PublicShell>{children}</PublicShell> : <>
          <div className="flex min-h-screen">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <Header />
              <BreakingTicker />
              <main id="main" className="flex-1 px-4 pb-24 pt-5 md:px-6 lg:pb-10"><AfterHydration>{children}</AfterHydration></main>
              <footer className="hidden border-t border-line px-6 py-4 text-xs text-faint lg:block">
                {BRAND.name} shows headlines and short excerpts with links to the original publishers. Stories belong to their publishers.
                {" "}<a href="/about" className="underline hover:text-ink">How it works</a>
              </footer>
            </div>
          </div>
          <MobileNav />
          </>}
        </Providers>
      </body>
    </html>
  );
}

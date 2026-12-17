import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";
import Providers from "@/components/Providers";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import MobileNav from "@/components/layout/MobileNav";
import BreakingTicker from "@/components/news/BreakingTicker";
import { BRAND } from "@/lib/brand";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
// Manrope (the wordmark's typeface) for headlines and titles; Inter for reading text and interface.
const display = Manrope({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  applicationName: BRAND.name,
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  openGraph: { type: "website", siteName: BRAND.name, title: `${BRAND.name} — ${BRAND.tagline}`, description: BRAND.description, url: "/" },
  twitter: { card: "summary_large_image", title: `${BRAND.name} — ${BRAND.tagline}`, description: BRAND.description },
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f8fafc" }, { color: "#101827" }],
  width: "device-width",
  initialScale: 1,
};

// Applies the saved theme before first paint to avoid a flash.
const themeScript = `try{var p=JSON.parse(localStorage.getItem('wnp.prefs.v1')||'{}');if(p.theme==='light'){document.documentElement.classList.add('light')}else{document.documentElement.classList.add('dark')}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-brand focus:px-3 focus:py-1.5 focus:text-white">
          Skip to content
        </a>
        <Providers>
          <div className="flex min-h-screen">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <Header />
              <BreakingTicker />
              <main id="main" className="flex-1 px-4 pb-24 pt-5 md:px-6 lg:pb-10">{children}</main>
              <footer className="hidden border-t border-line px-6 py-4 text-xs text-faint lg:block">
                {BRAND.name} shows headlines and short excerpts with links to the original publishers. Stories belong to their publishers.
                {" "}<a href="/about" className="underline hover:text-ink">How it works</a>
              </footer>
            </div>
          </div>
          <MobileNav />
        </Providers>
      </body>
    </html>
  );
}

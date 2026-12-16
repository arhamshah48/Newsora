import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";
import Providers from "@/components/Providers";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import MobileNav from "@/components/layout/MobileNav";
import BreakingTicker from "@/components/news/BreakingTicker";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const serif = Newsreader({ subsets: ["latin"], variable: "--font-serif", display: "swap", weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "WhatsNewPeeps — The World. What's New. All in One Place.", template: "%s · WhatsNewPeeps" },
  description: "Global news from trusted publishers, automatically collected, grouped and summarised. No account needed.",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0a0c0f" }, { color: "#0a0c0f" }],
  width: "device-width",
  initialScale: 1,
};

// Applies the saved theme before first paint to avoid a flash.
const themeScript = `try{var p=JSON.parse(localStorage.getItem('wnp.prefs.v1')||'{}');if(p.theme==='light'){document.documentElement.classList.add('light')}else{document.documentElement.classList.add('dark')}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-1.5 focus:text-black">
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
                WhatsNewPeeps shows headlines and short excerpts with links to the original publishers. Stories belong to their publishers.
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

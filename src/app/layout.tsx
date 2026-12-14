import type { Metadata, Viewport } from "next";
import { Permanent_Marker, Shantell_Sans } from "next/font/google";
import "./globals.css";

const hand = Shantell_Sans({
  variable: "--font-shantell",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const marker = Permanent_Marker({
  variable: "--font-permanent-marker",
  subsets: ["latin"],
  weight: "400",
});

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3100";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "Flick — drop text, share a link",
  description: "Type text, share a private link, edit together live. AI agents: see /llms.txt",
  alternates: { types: { "text/plain": "/llms.txt" } },
  referrer: "no-referrer",
  robots: { index: true, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#070b2b",
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hand.variable} ${marker.variable} antialiased`}>
      <body className="h-dvh overflow-hidden">
        <noscript>
          <p style={{ padding: 16, fontFamily: "sans-serif" }}>
            Flick needs JavaScript in a browser. AI agents and scripts: read <a href="/llms.txt">/llms.txt</a> to create, read and edit notes over a simple API.
          </p>
        </noscript>
        {children}
      </body>
    </html>
  );
}

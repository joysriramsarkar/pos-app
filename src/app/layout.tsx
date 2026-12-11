import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { OfflineProvider } from "@/lib/offline/offline-context";
import { I18nProvider } from "@/components/providers/I18nProvider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { KeyboardViewport } from "@/components/providers/KeyboardViewport";

/**
 * Fonts are system stacks (see globals.css) — no Google Fonts fetch at build time.
 * This keeps `next build` working offline / behind firewalls.
 */

// Absolute site URL for metadata resolution (icons, canonical/OG links).
// Builds may run without runtime env, so fall back to the official domain;
// override with NEXT_PUBLIC_SITE_URL when deploying elsewhere.
function resolveSiteUrl(): URL {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    return new URL(configured || "https://pos.onuron.org");
  } catch {
    return new URL("https://pos.onuron.org");
  }
}

const SITE_URL = resolveSiteUrl().toString().replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: {
    default: "Onuron POS — বাংলাদেশের স্মার্ট POS সফটওয়্যার | Billing & Inventory",
    template: "%s | Onuron POS",
  },
  description:
    "বাংলাদেশের দোকানের জন্য স্মার্ট POS সফটওয়্যার — দ্রুত বিলিং, ইনভেন্টরি, বাকির হিসাব ও রিপোর্ট। Android অ্যাপ ও ওয়েব পোর্টাল, অফলাইনেও কাজ করে।",
  keywords: [
    "POS সফটওয়্যার",
    "পস সফটওয়্যার বাংলাদেশ",
    "দোকানের হিসাব সফটওয়্যার",
    "POS software Bangladesh",
    "billing software Bangladesh",
    "inventory software",
    "point of sale Bangladesh",
    "Onuron POS",
    "বাকির হিসাব অ্যাপ",
  ],
  authors: [{ name: "Onuron", url: SITE_URL }],
  creator: "Onuron",
  publisher: "Onuron",
  applicationName: "Onuron POS",
  category: "Business",
  alternates: {
    canonical: "/",
    languages: { "bn-BD": "/", "en-US": "/" },
  },
  openGraph: {
    title: "Onuron POS — বাংলাদেশের স্মার্ট POS সফটওয়্যার",
    description:
      "Fast billing, inventory, customer credit tracking and sales reports for shops in Bangladesh. Android app & web portal — works offline.",
    url: SITE_URL,
    siteName: "Onuron POS",
    locale: "bn_BD",
    alternateLocale: ["en_US"],
    type: "website",
    images: [
      {
        url: `${SITE_URL}/opengraph-image`,
        width: 1200,
        height: 630,
        alt: "Onuron POS — smart billing, inventory and credit tracking for Bangladeshi shops",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Onuron POS — Smart POS Software for Bangladeshi Shops",
    description:
      "Fast billing, inventory, credit tracking and reports. Android app & web portal, works offline.",
    images: [
      {
        url: `${SITE_URL}/twitter-image`,
        alt: "Onuron POS — smart billing, inventory and credit tracking for Bangladeshi shops",
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon.ico" }
    ],
    apple: "/icon-512.png",
  },
  manifest: "/manifest.json",
};

// Structured data: factual product identity only (no fabricated ratings/prices).
const jsonLdSchemas = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Onuron",
    url: SITE_URL,
    contactPoint: {
      "@type": "ContactPoint",
      email: "support@onuron.org",
      contactType: "customer support",
      availableLanguage: ["bn", "en"],
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "Onuron POS",
    url: SITE_URL,
    inLanguage: ["bn", "en"],
    publisher: { "@id": `${SITE_URL}/#organization` },
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#app`,
    name: "Onuron POS",
    url: SITE_URL,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Android, Web",
    description:
      "Smart point-of-sale system for shops: fast billing, inventory management, customer credit (baki) tracking and sales reports. Works offline and syncs when back online.",
    inLanguage: ["bn", "en"],
    publisher: { "@id": `${SITE_URL}/#organization` },
  },
];

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  // Keyboard must overlay the layout instead of shrinking it. Resizing the
  // layout squeezed POS pages into the strip above the keyboard and made
  // virtualized lists collapse. Bottom chrome is hidden via `keyboard-open`.
  interactiveWidget: "overlays-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1a1a" },
  ],
};

import { SplashScreenRemover } from "@/components/providers/SplashScreenRemover";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchemas) }}
        />
        <div
          id="splash-screen"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#ffffff',
            transition: 'opacity 0.3s ease',
          }}
        >
          <img src="/logo.svg" alt="Onuron POS" style={{ width: '80px', height: '80px' }} />
          <p style={{ marginTop: '14px', color: '#2563eb', fontWeight: 600, fontSize: '18px', fontFamily: 'sans-serif' }}>
            Onuron POS
          </p>
          <div
            style={{
              marginTop: '18px',
              width: '28px',
              height: '28px',
              border: '3px solid #e5e7eb',
              borderTopColor: '#2563eb',
              borderRadius: '50%',
              animation: 'splash-spin 0.8s linear infinite',
            }}
          />
          <style dangerouslySetInnerHTML={{ __html: '@keyframes splash-spin { to { transform: rotate(360deg); } }' }} />
        </div>

        <SplashScreenRemover />
        <KeyboardViewport />

        <ErrorBoundary>
          <SessionProvider>
            <OfflineProvider>
              <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
                <I18nProvider>
                  {children}
                  <Toaster />
                </I18nProvider>
              </ThemeProvider>
            </OfflineProvider>
          </SessionProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}


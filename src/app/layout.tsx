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

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: "Onuron POS",
  description: "Smart Multi-Tenant Point of Sale (POS) System. Fast billing, inventory management, and customer credit tracking.",
  keywords: ["POS", "Point of Sale", "Onuron POS", "Billing", "Inventory", "Store Management"],
  authors: [{ name: "Onuron" }],
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon.ico" }
    ],
    apple: "/icon-512.png",
  },
  manifest: "/manifest.json",
};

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


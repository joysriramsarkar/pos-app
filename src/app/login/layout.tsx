import type { Metadata } from "next";
import type { ReactNode } from "react";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://pos.onuron.org";

export const metadata: Metadata = {
  title: "Login",
  description:
    "Sign in to Onuron POS — smart billing, inventory and customer credit tracking for your shop. Android app & web portal.",
  alternates: { canonical: `${SITE_URL}/login` },
  openGraph: {
    title: "Login | Onuron POS",
    description:
      "Sign in to Onuron POS — smart billing, inventory and customer credit tracking for your shop.",
    url: `${SITE_URL}/login`,
    type: "website",
    locale: "bn_BD",
    alternateLocale: ["en_US"],
    siteName: "Onuron POS",
    images: [
      {
        url: `${SITE_URL}/opengraph-image`,
        width: 1200,
        height: 630,
        alt: "Onuron POS \u2014 smart billing, inventory and credit tracking for Bangladeshi shops",
      },
    ],
  },
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}

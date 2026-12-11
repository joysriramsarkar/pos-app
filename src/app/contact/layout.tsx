import type { Metadata } from "next";
import type { ReactNode } from "react";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://pos.onuron.org";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact the Onuron POS team — support for billing, inventory, account and technical questions. Email support@onuron.org.",
  alternates: { canonical: `${SITE_URL}/contact` },
  openGraph: {
    title: "Contact | Onuron POS",
    description:
      "Contact the Onuron POS team — support for billing, inventory, account and technical questions.",
    url: `${SITE_URL}/contact`,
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

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}

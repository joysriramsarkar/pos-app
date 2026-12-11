import type { Metadata } from "next";
import type { ReactNode } from "react";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://pos.onuron.org";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Open your Onuron POS account — set up your shop, add products and start billing in minutes. Works on Android and the web.",
  alternates: { canonical: `${SITE_URL}/register` },
  openGraph: {
    title: "Create Account | Onuron POS",
    description:
      "Open your Onuron POS account — set up your shop, add products and start billing in minutes.",
    url: `${SITE_URL}/register`,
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

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return children;
}

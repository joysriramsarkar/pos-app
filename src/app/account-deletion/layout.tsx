import type { Metadata } from "next";
import type { ReactNode } from "react";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://pos.onuron.org";

export const metadata: Metadata = {
  title: "Account Deletion",
  description:
    "Request deletion of your Onuron POS user account or an entire business account, and learn what data is removed.",
  alternates: { canonical: `${SITE_URL}/account-deletion` },
  openGraph: {
    title: "Account Deletion | Onuron POS",
    description:
      "Request deletion of your Onuron POS user account or an entire business account.",
    url: `${SITE_URL}/account-deletion`,
    type: "website",
    locale: "bn_BD",
    alternateLocale: ["en_US"],
    siteName: "Onuron POS",
  },
};

export default function AccountDeletionLayout({ children }: { children: ReactNode }) {
  return children;
}

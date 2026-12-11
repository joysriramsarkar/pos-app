import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://pos.onuron.org";

/**
 * Only genuinely public pages belong in the sitemap. Authenticated POS
 * screens are excluded by robots.txt and the login proxy redirect.
 * "/" 307-redirects signed-out visitors to /login, so /login is the
 * canonical entry point Google should index.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${SITE_URL}/login`, lastModified, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/register`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/contact`, lastModified, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE_URL}/privacy-policy`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/terms`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/account-deletion`, lastModified, changeFrequency: "yearly", priority: 0.4 },
  ];
}

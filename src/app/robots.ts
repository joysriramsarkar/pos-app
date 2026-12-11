import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://pos.onuron.org";

/**
 * Crawl rules for the public site. The POS app itself (billing screens,
 * onboarding, debug) sits behind login and must stay out of the index;
 * /api/ returns JSON and is never useful to crawlers.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/_next/", "/pos", "/onboarding", "/debug"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

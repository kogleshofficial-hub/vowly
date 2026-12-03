import type { MetadataRoute } from "next";

const BASE_URL = "https://vowly-ochre.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/explore", "/leaderboard", "/auth"],
      disallow: ["/dashboard", "/settings", "/verify", "/api/"],
    },
    sitemap: BASE_URL + "/sitemap.xml",
    host: BASE_URL,
  };
}

import type { MetadataRoute } from "next";

const BASE_URL = "https://vowly-ochre.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  // Only include canonical, indexable public URLs.
  // Explore and Leaderboard currently redirect signed-out crawlers to /auth.
  // /auth itself declares the homepage as its canonical URL.
  return [
    { url: BASE_URL + "/", lastModified, changeFrequency: "daily", priority: 1 },
  ];
}

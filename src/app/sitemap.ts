import type { MetadataRoute } from "next";

const BASE_URL = "https://vowly-ochre.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: BASE_URL + "/", lastModified, changeFrequency: "daily", priority: 1 },
    { url: BASE_URL + "/explore", lastModified, changeFrequency: "hourly", priority: 0.9 },
    { url: BASE_URL + "/leaderboard", lastModified, changeFrequency: "daily", priority: 0.8 },
    { url: BASE_URL + "/auth", lastModified, changeFrequency: "monthly", priority: 0.7 },
  ];
}

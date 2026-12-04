import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthenticatedApp } from "@/components/shell/AuthenticatedApp";

export const metadata: Metadata = {
  title: "Explore real public check-ins · VOWLY",
  description: "Discover daily progress shared publicly by VOWLY members. View real check-ins before creating your own small accountability squad.",
  alternates: { canonical: "https://vowly-ochre.vercel.app/explore" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Explore real public check-ins · VOWLY",
    description: "A live window of real public check-ins, with older proof trails kept searchable in the archive.",
    url: "https://vowly-ochre.vercel.app/explore",
    siteName: "VOWLY",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Explore real public check-ins · VOWLY",
    description: "Discover real progress from people who chose to share it.",
  },
};

export default function ExploreLayout({ children }: { children: ReactNode }) {
  return <AuthenticatedApp>{children}</AuthenticatedApp>;
}

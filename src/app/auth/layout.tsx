import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in or create an account · VOWLY",
  description: "Sign in to VOWLY or create an account to keep your daily promises with a small accountability squad.",
  alternates: { canonical: "/auth" },
  robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://vowly-ochre.vercel.app"),
  title: "VOWLY · Prove Your Word",
  description: "Build daily habits with a small accountability squad. Record check-ins, protect your streak, and keep your promises visible.",
  applicationName: "VOWLY",
  keywords: ["habit tracker", "accountability squad", "daily streak app", "study accountability", "VOWLY"],
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  authors: [{ name: "Koglesh R. Murugan" }],
  creator: "Koglesh R. Murugan",
  verification: {
    google: "LI6z3Avdq6RsVP2faZ6nlhcbRwvnMIdjJkrSBygvnZM",
  },
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/vowly-icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/vowly-icon.svg", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VOWLY",
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF9F6",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

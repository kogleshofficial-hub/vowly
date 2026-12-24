import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://vowly-ochre.vercel.app"),
  title: "VOWLY · Keep the Promise",
  description: "Build consistent habits with a private 2 to 4 person accountability squad. Capture daily visual check-ins, support your people, and keep your personal progress protected.",
  applicationName: "VOWLY",
  keywords: ["habit tracker", "accountability squad", "daily check-in", "study accountability", "VOWLY"],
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
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="architectural-theme">{children}</body>
    </html>
  );
}

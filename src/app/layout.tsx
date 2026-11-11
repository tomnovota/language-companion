import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Language Companion",
  description: "A learning companion for navigating real-world conversations.",
  // Added to the home screen, the app opens full screen like an installed app.
  appleWebApp: { capable: true, title: "Companion", statusBarStyle: "default" }
};

export const viewport: Viewport = {
  themeColor: "#f8f8f3",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

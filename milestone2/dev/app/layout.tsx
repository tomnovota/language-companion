import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Language Companion",
  description: "A learning companion for navigating real-world conversations."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpiceCraft Demo — QR Restaurant Ordering",
  description: "QR restaurant ordering, live kitchen display, billing, and stock management.",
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

import type { Viewport } from "next";
import type { ReactNode } from "react";
import { Caveat, Plus_Jakarta_Sans } from "next/font/google";
import "./customer.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-caveat",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#FCFCFA",
};

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <div className={`cust ${jakarta.variable} ${caveat.variable}`}>{children}</div>;
}

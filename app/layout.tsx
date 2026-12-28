import "@fontsource-variable/manrope";
import "./shop.css";
import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "PharmaConnect — Pharmacy workspace",
  description: "Pharmacy website, inventory and compliance readiness pilot",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

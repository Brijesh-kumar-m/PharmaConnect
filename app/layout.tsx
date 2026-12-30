import "@fontsource-variable/manrope";
import "./shop.css";
import type { Metadata } from "next";
import "./globals.css";
import "./designs.css";
import "./collection.css";
import "./pricing.css";
import "./contact.css";
export const metadata: Metadata = {
  title: "PharmaConnect — Pharmacy workspace",
  description:
    "Manage your pharmacy website and publish reviewed medicine availability.",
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

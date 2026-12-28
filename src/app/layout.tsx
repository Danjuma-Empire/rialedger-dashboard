import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RIA Ledger | Platform overview",
  description: "Private, aggregate-only platform operations dashboard for RIA Ledger.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

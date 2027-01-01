import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Onitama — Two Player Online",
  description: "A two-player Onitama board game you play in two browsers.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

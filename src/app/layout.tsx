import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Refinery International",
  description: "Raising and refining the next generation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Creation Platform",
  description: "Generate websites, SaaS apps, content, and more from a single prompt.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

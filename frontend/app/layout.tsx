import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "SecureVault - Financial Records",
  description: "Privacy-First Encrypted Financial Management",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">
        <div className="min-h-screen bg-slate-900">
          <div className="container mx-auto px-6 py-12 max-w-7xl">
            <Providers>{children}</Providers>
          </div>
        </div>
      </body>
    </html>
  );
}

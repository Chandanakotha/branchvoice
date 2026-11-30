import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BranchVoice — QR voice assistants for bank branches",
  description: "Create a QR-powered voice assistant for your bank branch: forms, documents and counter directions in English, Telugu and Hindi.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

// Each response carries its own script nonce (see middleware.ts), so pages are rendered per request.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Pwa } from "@/components/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Gardez field planner", template: "%s · Gardez" },
  description: "Weekly plans, missions, and partner workplans for the UNDP Gardez field office.",
  robots: { index: false, follow: false },
  applicationName: "UNDP SE Missions",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SE Missions", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#003865",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        {children}
        <Pwa />
      </body>
    </html>
  );
}

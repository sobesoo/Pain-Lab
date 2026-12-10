import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "PainLab — simulateur et guide de panification",
  description: "Créez votre recette de pain sur mesure, avec rétroplanning, alertes et carnet de bord.",
  manifest: "/manifest.webmanifest",
  applicationName: "PainLab",
  appleWebApp: { capable: true, title: "PainLab", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#b45309",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="bg-amber-50 text-stone-900 antialiased">{children}</body>
    </html>
  );
}

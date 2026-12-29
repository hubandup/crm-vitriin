import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";
import { readTheme } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CRM Vitriin", template: "%s · CRM Vitriin" },
  description: "Espace commercial Vitriin.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Sombre par défaut. Le thème est posé dès le rendu serveur : aucun clignotement à l'ouverture.
  const theme = await readTheme();
  return (
    <html lang="fr" data-theme={theme}>
      <body>{children}</body>
    </html>
  );
}

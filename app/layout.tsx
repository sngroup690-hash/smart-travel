import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { FournisseurSession } from "@/components/travel/Session";
import { LangueAuDemarrage } from "@/components/travel/BoutonsAffichage";
import { SCRIPT_LANGUE } from "@/lib/i18n/traduire";
import { PixelMeta } from "@/components/travel/PixelMeta";
import ProposerInstallation from "@/components/travel/ProposerInstallation";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

const ADRESSE = "https://travel.smartbookcm.com";
// Frank (18/11/2026) : l'aperçu du lien montre le voyage (les 20 destinations), pas sa photo.
const TITRE_APERCU = "Smart TRAVEL : 20 pays, un vrai plan pour partir";
const TEXTE_APERCU = "Canada, France, Allemagne, Belgique, Royaume-Uni, Australie et 14 autres pays : pour étudier, travailler, apprendre la langue ou voyager, les démarches officielles et les vrais montants en FCFA, pays par pays.";

export const metadata: Metadata = {
  metadataBase: new URL(ADRESSE),
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: ADRESSE,
    siteName: "Smart TRAVEL",
    title: TITRE_APERCU,
    description: TEXTE_APERCU,
    images: [{ url: "/apercu-voyage.jpg", width: 1200, height: 630, alt: TITRE_APERCU }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITRE_APERCU,
    description: TEXTE_APERCU,
    images: ["/apercu-voyage.jpg"],
  },
  title: {
    default: "Smart TRAVEL",
    template: "%s · Smart TRAVEL",
  },
  description: "L'assistant qui accompagne les Africains qui partent étudier, travailler ou voyager à l'étranger : démarches officielles, montants réels, adresses locales.",
  applicationName: "Smart TRAVEL",
  appleWebApp: {
    capable: true,
    title: "Smart TRAVEL",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icones/icone.svg", type: "image/svg+xml" },
      { url: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icones/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#060d09",
};

// Applique le thème choisi (jour par défaut depuis le 19/11, nuit si la personne l'a choisie) avant le premier affichage, pour éviter un éclair blanc.
const SCRIPT_THEME = `try{var t=localStorage.getItem("tv-theme");document.documentElement.setAttribute("data-theme",t==="dark"?"dark":"light")}catch(e){document.documentElement.setAttribute("data-theme","light")}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_LANGUE }} />
      </head>
      <body className={`${inter.variable} ${poppins.variable} antialiased`}>
        <FournisseurSession>{children}</FournisseurSession>
        <PixelMeta />
        <LangueAuDemarrage />
        <ProposerInstallation />
      </body>
    </html>
  );
}

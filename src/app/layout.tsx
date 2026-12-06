import type { Metadata, Viewport } from "next";
import {
  Inter_Tight,
  Noto_Sans_Bengali,
  Hind_Siliguri,
  Galada,
  Caveat,
  JetBrains_Mono,
} from "next/font/google";
import { AppProviders } from "@/components/providers/app-providers";
import { getEnv } from "@/lib/env";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-bengali",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

const galada = Galada({
  subsets: ["bengali"],
  weight: "400",
  variable: "--font-galada",
  display: "swap",
  preload: false,
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
  preload: false,
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  preload: false,
});

const title = "Porjukti Agentic Notes — Bangla-first AI paper notebook by Projukti Labs";
const description =
  "Porjukti Agentic Notes by Projukti Labs: Bangla-first AI notebook with Guided Smart Fill across 42 print-ready A4 templates, paper canvas, Bangla voice dictation, PDF assistant & scheduled agents.";

export function generateMetadata(): Metadata {
  const appUrl = getEnv().NEXT_PUBLIC_APP_URL;
  return {
    metadataBase: new URL(appUrl),
    title: {
      default: title,
      template: "%s · Porjukti Agentic Notes",
    },
    description,
    applicationName: "Porjukti Agentic Notes",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Porjukti Notes",
    },
    keywords: [
      "Porjukti Agentic Notes",
      "Projukti Labs",
      "Bangla notebook",
      "AI notebook",
      "agentic notebook",
      "Bangladesh study app",
      "Bangla note taking",
      "digital paper notebook",
      "AI study assistant",
      "A4 vector PDF export",
    ],
    authors: [{ name: "Projukti Labs" }],
    creator: "Projukti Labs",
    publisher: "Projukti Labs",
    category: "productivity",
    openGraph: {
      type: "website",
      url: appUrl,
      siteName: "Porjukti Agentic Notes",
      title,
      description,
      locale: "bn_BD",
      alternateLocale: ["en_US"],
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          alt: "Porjukti Agentic Notes — Bangla-first AI Paper Notebook by Projukti Labs",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og-image.jpg"],
    },
    robots: {
      index: true,
      follow: true,
    },
    icons: {
      icon: "/icon.svg",
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf7ee" },
    { media: "(prefers-color-scheme: dark)", color: "#14110e" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${interTight.variable} ${notoSansBengali.variable} ${hindSiliguri.variable} ${galada.variable} ${caveat.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-paper text-ink antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

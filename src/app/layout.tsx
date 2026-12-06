import type { Metadata, Viewport } from "next";
import { Inter_Tight, Hind_Siliguri, Galada, Caveat, JetBrains_Mono } from "next/font/google";
import { AppProviders } from "@/components/providers/app-providers";
import { getEnv } from "@/lib/env";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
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

const title = "PL Agentic Notebook — Bangla-first AI paper notebook";
const description =
  "Bangla-first AI notebook for Bangladesh: Guided Smart Fill across 42 print-ready A4 templates (CV, applications, vouchers, CQ/MCQ, office notices), real paper canvas, Bangla voice dictation, PDF study assistant, A4 vector export & scheduled agents.";

export function generateMetadata(): Metadata {
  const appUrl = getEnv().NEXT_PUBLIC_APP_URL;
  return {
    metadataBase: new URL(appUrl),
    title: {
      default: title,
      template: "%s · PL Agentic Notebook",
    },
    description,
    applicationName: "PL Agentic Notebook",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "PL Notebook",
    },
    keywords: [
      "Bangla notebook",
      "AI notebook",
      "agentic notebook",
      "Bangladesh study app",
      "Bangla note taking",
      "digital paper notebook",
      "AI study assistant",
      "PDF summarizer Bangla",
      "canvas notes",
      "Projukti Labs",
    ],
    authors: [{ name: "Projukti Labs" }],
    creator: "Projukti Labs",
    publisher: "Projukti Labs",
    category: "productivity",
    openGraph: {
      type: "website",
      url: appUrl,
      siteName: "PL Agentic Notebook",
      title,
      description,
      locale: "bn_BD",
      alternateLocale: ["en_US"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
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
      className={`${interTight.variable} ${hindSiliguri.variable} ${galada.variable} ${caveat.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-paper text-ink antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

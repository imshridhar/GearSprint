import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import { SiteShell } from "@/components/site/site-shell";
import { GlobalStructuredData } from "@/components/site/structured-data";
import { SITE_URL, siteConfig } from "@/components/site/site-data";
import { PwaRegister } from "@/components/pwa-register";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import "./globals.css";
import "./responsive.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display-next",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body-next",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${siteConfig.name} — Hackathons, Coding Sprints & Challenges`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.shortDescription,
  applicationName: siteConfig.name,
  referrer: "origin-when-cross-origin",
  authors: [{ name: siteConfig.brandName }],
  creator: siteConfig.brandName,
  publisher: siteConfig.brandName,
  category: "technology events & hackathons",
  other: {
    "DC.title": `${siteConfig.name} — Hackathons, Coding Sprints & Challenges`,
    "DC.creator": siteConfig.brandName,
    "DC.description": siteConfig.shortDescription,
    rating: "General",
  },
  alternates: {
    canonical: SITE_URL,
    languages: {
      "en-US": SITE_URL,
      "x-default": SITE_URL,
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  ...(siteConfig.verificationToken
    ? {
        verification: {
          google: siteConfig.verificationToken,
        },
      }
    : {}),
  openGraph: {
    title: `${siteConfig.name} — Hackathons, Coding Sprints & Challenges`,
    description: siteConfig.shortDescription,
    url: SITE_URL,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: siteConfig.x,
    creator: siteConfig.x,
    title: `${siteConfig.name} — Hackathons, Coding Sprints & Challenges`,
    description: siteConfig.shortDescription,
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: siteConfig.name,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d110f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      data-js="true"
      data-scroll-behavior="smooth"
      lang="en-IN"
      className={`${plusJakartaSans.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <link rel="author" href={`${siteConfig.mainSiteUrl}/about`} />
      </head>
      <body className="site-body">
        <GlobalStructuredData />
        <PwaRegister />
        <PwaInstallPrompt />
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}

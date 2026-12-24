import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";
import { Suspense } from "react";

import "./globals.css";
import { DeploymentModeProvider } from "@/components/providers/deployment-mode-provider";
import { BrandProvider } from "@/components/providers/brand-provider";
import { PlanLimitsProvider } from "@/components/providers/plan-limits-provider";
import { PublicSettingsProvider } from "@/components/providers/public-settings-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { MotionProvider } from "@/components/providers/motion-provider";
import {
  AppLoadingOverlay,
  getAppLoadingInitScript,
} from "@/components/shared/app-loading-overlay";
import { BuildWatchdog } from "@/components/shared/build-watchdog";
import { ScrollToTop } from "@/components/shared/scroll-to-top";
import { WebMCPProvider } from "@/components/providers/webmcp-provider";
import { StructuredData } from "@/components/seo/structured-data";
import { Toaster } from "@/components/ui/sonner";
import { getThemeInitScript } from "@/features/theme/init-script";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getIdentity } from "@/lib/config/identity";
import { getLimits } from "@/lib/config/limits";
import { getRuntimePublicSettings } from "@/lib/config/public-server";
import { initializeServerConfig } from "@/lib/config/server-init";
import { getDeploymentMode } from "@/lib/deployment";
import { env } from "@/lib/env";
import { themeCookieKey, themeStorageKey } from "@/features/theme/types";
import {
  getOrganizationStructuredData,
  getWebsiteStructuredData,
} from "@/lib/seo/structured-data";
import { absoluteUrl, getSiteUrl } from "@/lib/seo/site";
import { getBuildId } from "@/lib/build-id";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const brandFont = localFont({
  src: "../public/fonts/ApfelGrotezk-Fett.woff2",
  variable: "--font-brand",
  display: "swap",
  weight: "700",
});

const mittelFont = localFont({
  src: "../public/fonts/ApfelGrotezk-Mittel.woff2",
  variable: "--font-mittel",
  display: "swap",
  weight: "500",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1c1e" },
  ],
};

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  await deferToRuntimeConfig();
  const identity = getIdentity();
  const siteUrl = getSiteUrl();
  const siteName = identity.productName;
  const siteDescription = identity.description;
  const siteIconUrl = identity.iconUrl ?? "/logo.svg";
  const siteOgImageUrl = identity.ogImageUrl ?? "/opengraph-image";

  return {
    applicationName: siteName,
    alternates: {
      canonical: "/",
    },
    description: siteDescription,
    metadataBase: siteUrl,
    openGraph: {
      description: siteDescription,
      images: [
        {
          alt: `${siteName} social preview`,
          height: 630,
          url: siteOgImageUrl,
          width: 1200,
        },
      ],
      locale: "en_US",
      siteName,
      title: siteName,
      type: "website",
      url: siteUrl.toString(),
    },
    robots: {
      follow: true,
      googleBot: {
        follow: true,
        index: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
      index: true,
    },
    title: {
      default: siteName,
      template: `%s | ${siteName}`,
    },
    icons: {
      apple: siteIconUrl,
      icon: siteIconUrl,
      shortcut: siteIconUrl,
    },
    twitter: {
      card: "summary_large_image",
      description: siteDescription,
      images: [identity.ogImageUrl ?? "/twitter-image"],
      title: siteName,
    },
    ...(env.GOOGLE_SITE_VERIFICATION
      ? {
          verification: {
            google: env.GOOGLE_SITE_VERIFICATION,
          },
        }
      : {}),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await deferToRuntimeConfig();
  initializeServerConfig();

  const identity = getIdentity();
  const siteUrl = getSiteUrl();
  const siteName = identity.productName;
  const siteDescription = identity.description;
  const siteTagline = identity.tagline;
  const siteSameAs = identity.socialLinks;
  const publicSettings = getRuntimePublicSettings();
  const limits = getLimits().tiers;
  const bootstrapSettings = JSON.stringify(publicSettings).replace(
    /</g,
    "\\u003c",
  );
  const organizationStructuredData = getOrganizationStructuredData({
    address: {
      addressCountry: identity.legal.country,
      streetAddress: identity.legal.address,
    },
    description: siteTagline,
    email: identity.supportEmail,
    logoUrl: absoluteUrl(identity.logoUrl ?? "/logo.svg"),
    name: siteName,
    sameAs: siteSameAs,
    url: siteUrl.toString(),
  });
  const websiteStructuredData = getWebsiteStructuredData({
    description: siteDescription,
    name: siteName,
    url: siteUrl.toString(),
  });
  const buildId = getBuildId();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistMono.variable} ${brandFont.variable} ${mittelFont.variable} ${inter.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-background text-foreground selection:bg-primary selection:text-primary-foreground"
      >
        <Script id="requo-public-settings-bootstrap" strategy="beforeInteractive">
          {`window.__REQUO_PUBLIC_SETTINGS__=${bootstrapSettings};`}
        </Script>
        <PublicSettingsProvider settings={publicSettings}>
          <PlanLimitsProvider limits={limits}>
            <BrandProvider
              value={{
                logoMode: identity.logoMode,
                logoUrl: identity.logoUrl,
                productName: identity.productName,
                subtitle: "Service workflow",
              }}
            >
              <AppLoadingOverlay />
              <Script id="requo-theme-init" strategy="beforeInteractive">
                {getThemeInitScript({
                  cookieKey: themeCookieKey,
                  storageKey: themeStorageKey,
                })}
              </Script>
              <Script id="requo-app-loading-init" strategy="beforeInteractive">
                {getAppLoadingInitScript()}
              </Script>
              <div id="app-root-content">
                <StructuredData
                  data={organizationStructuredData}
                  id="requo-organization-structured-data"
                />
                <StructuredData
                  data={websiteStructuredData}
                  id="requo-website-structured-data"
                />
                <ThemeProvider
                  defaultTheme="system"
                  disableTransitionOnChange
                  enableSystem
                  storageKey={themeStorageKey}
                >
                  <DeploymentModeProvider mode={getDeploymentMode()}>
                    <Suspense fallback={null}>
                      <ScrollToTop />
                      <WebMCPProvider />
                    </Suspense>
                    <MotionProvider>
                      <TooltipProvider>{children}</TooltipProvider>
                      <Toaster />
                      <BuildWatchdog buildId={buildId} />
                    </MotionProvider>
                  </DeploymentModeProvider>
                </ThemeProvider>
              </div>
            </BrandProvider>
          </PlanLimitsProvider>
        </PublicSettingsProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";

import { getIdentity } from "@/lib/config/identity";

/**
 * Identity values are resolved from runtime configuration when the server
 * process loads. These exports remain constants so the ~90 existing importers
 * keep working; runtime metadata/routes call the functions below so a
 * deployment's environment determines its identity without a rebuild.
 */
const identity = getIdentity();

export const siteName = identity.productName;
export const siteTwitterHandle = identity.twitterHandle;
export const siteTagline = identity.tagline;
export const siteDescription = identity.description;

/** Configured social profiles for Organization `sameAs` and marketing footer. */
export const siteSameAs = identity.socialLinks;

const defaultSocialImagePath = "/opengraph-image";

export const siteIconUrl = identity.iconUrl ?? "/logo.svg";
export const siteOgImageUrl = identity.ogImageUrl ?? defaultSocialImagePath;

export type PageMetadataOptions = {
  title?: string;
  absoluteTitle?: string;
  description: string;
  pathname?: string;
  noIndex?: boolean;
  imagePath?: string;
  twitterImagePath?: string;
  imageAlt?: string;
  brandTitle?: boolean;
  openGraphType?: "website" | "article";
  openGraphOverrides?: Partial<NonNullable<Metadata["openGraph"]>>;
  twitterOverrides?: Partial<NonNullable<Metadata["twitter"]>>;
};

/**
 * Thrown when none of the supported fallback sources (`BETTER_AUTH_URL` or
 * the dev-only `http://localhost:3000` default) can produce
 * a usable `metadataBase`. This fails the build rather than letting Next emit
 * relative OG/Twitter URLs that will not resolve.
 */
export class MetadataBaseResolutionError extends Error {
  override readonly name = "MetadataBaseResolutionError";
}

function normalizeConfiguredUrl(url: string) {
  const normalized = new URL(url);

  normalized.pathname = "/";
  normalized.search = "";
  normalized.hash = "";

  return normalized;
}

/**
 * Resolves the site's `metadataBase` using the documented fallback ladder:
 *
 * 1. `BETTER_AUTH_URL` (production and explicit local override)
 * 2. `http://localhost:3000` (development only)
 *
 * Throws `MetadataBaseResolutionError` when none of the sources resolves, so
 * that a permanent misconfiguration fails the Next.js build instead of
 * silently emitting relative social URLs.
 */
export function assertMetadataBaseResolvable(): URL {
  // `REQUO_DOMAIN` is the configured canonical origin. Read it through the
  // runtime config resolver so config-file/env validation stays authoritative.
  if (process.env.REQUO_DOMAIN?.trim()) {
    return normalizeConfiguredUrl(getIdentity().domain);
  }

  const betterAuthUrl = process.env.BETTER_AUTH_URL?.trim();

  if (betterAuthUrl) {
    return normalizeConfiguredUrl(betterAuthUrl);
  }

  if (process.env.NODE_ENV === "development") {
    return new URL("http://localhost:3000");
  }

  throw new MetadataBaseResolutionError(
    "Set `BETTER_AUTH_URL` in production.",
  );
}

export function normalizePathname(pathname: string) {
  if (pathname === "/") {
    return pathname;
  }

  const withLeadingSlash = pathname.startsWith("/") ? pathname : `/${pathname}`;

  return withLeadingSlash.endsWith("/")
    ? withLeadingSlash.slice(0, -1)
    : withLeadingSlash;
}

function isAbsoluteHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeAssetUrl(value: string) {
  return isAbsoluteHttpUrl(value) ? value : normalizePathname(value);
}

export function getSiteUrl() {
  return assertMetadataBaseResolvable();
}

export function getSiteOrigin() {
  return getSiteUrl().origin;
}

export function absoluteUrl(pathname = "/") {
  if (isAbsoluteHttpUrl(pathname)) {
    return pathname;
  }

  return new URL(normalizePathname(pathname), getSiteUrl()).toString();
}

export function formatSiteTitle(title: string) {
  return title.includes(siteName) ? title : `${title} | ${siteName}`;
}

export function createNoIndexRobots() {
  return {
    googleBot: {
      follow: false,
      index: false,
      noimageindex: true,
    },
    follow: false,
    index: false,
  } satisfies NonNullable<Metadata["robots"]>;
}

export function createPageMetadata({
  title,
  absoluteTitle,
  description,
  pathname,
  noIndex = false,
  imagePath = identity.ogImageUrl ?? defaultSocialImagePath,
  twitterImagePath = identity.ogImageUrl ?? "/twitter-image",
  imageAlt = `${siteName} social preview`,
  brandTitle = true,
  openGraphType = "website",
  openGraphOverrides,
  twitterOverrides,
}: PageMetadataOptions): Metadata {
  const socialTitle = absoluteTitle
    ? absoluteTitle
    : title
      ? brandTitle
        ? formatSiteTitle(title)
        : title
      : siteName;

  const openGraph: NonNullable<Metadata["openGraph"]> = {
    description,
    ...(pathname ? { url: normalizePathname(pathname) } : {}),
    images: [
      {
        alt: imageAlt,
        height: 630,
        url: normalizeAssetUrl(imagePath),
        width: 1200,
      },
    ],
    locale: "en_US",
    siteName,
    title: socialTitle,
    type: openGraphType,
    ...(openGraphOverrides ?? {}),
  };

  const twitter: NonNullable<Metadata["twitter"]> = {
    card: "summary_large_image",
    creator: siteTwitterHandle,
    description,
    images: [normalizeAssetUrl(twitterImagePath)],
    site: siteTwitterHandle,
    title: socialTitle,
    ...(twitterOverrides ?? {}),
  };

  return {
    ...(absoluteTitle
      ? {
          title: {
            absolute: absoluteTitle,
          },
        }
      : title
        ? { title }
        : {}),
    description,
    ...(pathname
      ? {
          alternates: {
            canonical: normalizePathname(pathname),
          },
        }
      : {}),
    ...(noIndex ? { robots: createNoIndexRobots() } : {}),
    openGraph,
    twitter,
  };
}

export function createNoIndexMetadata({
  title,
  absoluteTitle,
  description,
}: {
  title?: string;
  absoluteTitle?: string;
  description: string;
}): Metadata {
  return createPageMetadata({
    absoluteTitle,
    brandTitle: false,
    description,
    noIndex: true,
    title,
  });
}

// Fail the build immediately when `metadataBase` cannot be resolved so that
// permanent misconfiguration surfaces at build time rather than producing
// relative OG/Twitter URLs on the deployed site.
assertMetadataBaseResolvable();

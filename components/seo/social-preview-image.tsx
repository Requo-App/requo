import { readFileSync } from "node:fs";
import { join } from "node:path";

import { siteDescription, siteName, siteTagline } from "@/lib/seo/site";

export const socialImageSize = {
  height: 630,
  width: 1200,
} as const;

export const socialImageContentType = "image/png";
export const socialImageAlt = `${siteName} social preview`;

const SOCIAL_TITLE_MAX_LENGTH = 60;

let logoDataUrl: string | null = null;
try {
  const svg = readFileSync(join(process.cwd(), "public/logo.svg"));
  logoDataUrl = `data:image/svg+xml;base64,${svg.toString("base64")}`;
} catch {
  logoDataUrl = null;
}

// Product screenshot shown on the main social cards. Loaded the same way as
// the logo (build-time read; the route prerenders to a static PNG).
let dashboardDataUrl: string | null = null;
try {
  const png = readFileSync(
    join(process.cwd(), "docs/assets/screenshots/dashboard-home.png"),
  );
  dashboardDataUrl = `data:image/png;base64,${png.toString("base64")}`;
} catch {
  dashboardDataUrl = null;
}

export function truncateSocialTitle(title: string, maxLength = SOCIAL_TITLE_MAX_LENGTH) {
  const normalized = title.trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

export type SocialPreviewImageProps = {
  /** Header/brand title. Defaults to `siteName`. Truncated at 60 characters. */
  title?: string;
  /** Short eyebrow-style line above the headline. Defaults to `siteTagline`. */
  subtitle?: string;
  /** Large headline below the brand row. Defaults to a product positioning line. */
  headline?: string;
  /** Supporting description paragraph. Defaults to `siteDescription`. */
  body?: string;
  /** Render the dashboard screenshot card under the copy (main social cards). */
  showScreenshot?: boolean;
};

const INK = "#172033";
const MUTED = "rgba(23,32,51,0.68)";
const FAINT = "rgba(23,32,51,0.45)";

export function SocialPreviewImage({
  title = siteName,
  subtitle = siteTagline,
  headline = "From first inquiry to final invoice.",
  body = siteDescription,
  showScreenshot = false,
}: SocialPreviewImageProps = {}) {
  const displayTitle = truncateSocialTitle(title);
  const words = headline.trim().split(/\s+/);
  const tail = words.length > 2 ? words.slice(-2).join(" ") : "";
  const head = tail ? words.slice(0, -2).join(" ") : headline;
  const withScreenshot = showScreenshot && dashboardDataUrl !== null;

  return (
    <div
      style={{
        alignItems: "center",
        background:
          "linear-gradient(135deg, #f7f4ee 0%, #ffffff 48%, #e7eefc 100%)",
        color: INK,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: withScreenshot ? "flex-start" : "center",
        overflow: "hidden",
        padding: "44px 56px 0",
        position: "relative",
        width: "100%",
      }}
    >
      {withScreenshot ? (
        <div
          style={{
            background:
              "radial-gradient(circle, rgba(244,114,182,0.55) 0%, rgba(251,146,60,0.35) 45%, rgba(251,146,60,0) 72%)",
            borderRadius: "999px",
            bottom: "-72px",
            height: "260px",
            left: "40px",
            opacity: 0.85,
            position: "absolute",
            width: "430px",
          }}
        />
      ) : null}
      {withScreenshot ? (
        <div
          style={{
            background:
              "radial-gradient(circle, rgba(147,197,253,0.55) 0%, rgba(196,181,253,0.35) 45%, rgba(196,181,253,0) 72%)",
            borderRadius: "999px",
            bottom: "-72px",
            height: "260px",
            opacity: 0.85,
            position: "absolute",
            right: "40px",
            width: "460px",
          }}
        />
      ) : null}

      <div
        style={{
          alignItems: "center",
          display: "flex",
          gap: "12px",
        }}
      >
        {logoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" height={38} src={logoDataUrl} width={38} />
        ) : (
          <span
            style={{
              fontSize: "30px",
              fontWeight: 700,
              letterSpacing: "-0.04em",
            }}
          >
            R
          </span>
        )}
        <span
          style={{
            fontSize: "30px",
            fontWeight: 700,
            letterSpacing: "-0.03em",
          }}
        >
          {displayTitle}
        </span>
      </div>

      <div
        style={{
          color: FAINT,
          fontSize: "15px",
          fontWeight: 600,
          letterSpacing: "0.18em",
          marginTop: "26px",
          textTransform: "uppercase",
        }}
      >
        {subtitle}
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          fontSize: "66px",
          fontWeight: 700,
          justifyContent: "center",
          letterSpacing: "-0.04em",
          lineHeight: 1.05,
          marginTop: "12px",
          maxWidth: "940px",
          textAlign: "center",
        }}
      >
        {head}
        {tail ? (
          <span style={{ color: "rgba(23,32,51,0.42)", marginLeft: "16px" }}>
            {tail}
          </span>
        ) : null}
      </div>

      <div
        style={{
          color: MUTED,
          fontSize: "24px",
          lineHeight: 1.45,
          marginTop: "16px",
          maxWidth: "780px",
          textAlign: "center",
        }}
      >
        {body}
      </div>

      {withScreenshot ? (
        <div
          style={{
            border: "1px solid rgba(23,32,51,0.12)",
            borderRadius: "18px",
            boxShadow: "0 30px 80px rgba(23,32,51,0.18)",
            display: "flex",
            height: "320px",
            marginTop: "36px",
            overflow: "hidden",
            position: "relative",
            width: "920px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt=""
            height={560}
            src={dashboardDataUrl ?? undefined}
            style={{ objectFit: "cover", objectPosition: "top center" }}
            width={920}
          />
        </div>
      ) : null}
    </div>
  );
}

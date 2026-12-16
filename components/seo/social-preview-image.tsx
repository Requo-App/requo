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

// Editorial serif for the headline (matches the reference social-card
// typography). Loaded like the logo/screenshot above; routes pass it via
// `socialImageFonts` so Node builds and the workerd bundle share one source.
let serifFontData: Buffer | null = null;
try {
  serifFontData = readFileSync(
    join(process.cwd(), "public/fonts/InstrumentSerif-Regular.ttf"),
  );
} catch {
  serifFontData = null;
}

// Sans companion (the repo's brand grotesque) for the brand row, eyebrow,
// and subline so only the headline runs in the editorial serif.
function loadFontFile(name: string): Buffer | null {
  try {
    return readFileSync(join(process.cwd(), name));
  } catch {
    return null;
  }
}

const sansMediumData = loadFontFile("public/fonts/Inter-Regular.otf");
const sansBoldData = loadFontFile("public/fonts/Inter-SemiBold.otf");

export const socialImageFonts = [
  ...(serifFontData
    ? [
        {
          name: "Instrument Serif",
          data: serifFontData,
          style: "normal" as const,
          weight: 400 as const,
        },
      ]
    : []),
  ...(sansMediumData
    ? [
        {
          name: "Inter",
          data: sansMediumData,
          style: "normal" as const,
          weight: 400 as const,
        },
      ]
    : []),
  ...(sansBoldData
    ? [
        {
          name: "Inter",
          data: sansBoldData,
          style: "normal" as const,
          weight: 600 as const,
        },
      ]
    : []),
];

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
  body = "Inquiries, quotes, follow-ups, and invoices — one calm workspace for service businesses.",
  showScreenshot = false,
}: SocialPreviewImageProps = {}) {
  const displayTitle = truncateSocialTitle(title);
  const words = headline.trim().split(/\s+/);
  const tail = words.length > 2 ? words.slice(-2).join(" ") : "";
  const head = tail ? words.slice(0, -2).join(" ") : headline;
  const withScreenshot = showScreenshot && dashboardDataUrl !== null;
  const showEyebrow = subtitle.trim() !== siteTagline.trim();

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
        padding: "40px 56px 0",
        position: "relative",
        width: "100%",
      }}
    >
      {withScreenshot ? (
        <div
          style={{
            background:
              "radial-gradient(circle, rgba(16,185,129,0.5) 0%, rgba(45,212,191,0.32) 45%, rgba(45,212,191,0) 72%)",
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
              "radial-gradient(circle, rgba(52,211,153,0.45) 0%, rgba(110,231,183,0.3) 45%, rgba(110,231,183,0) 72%)",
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
          fontFamily: "'Inter', sans-serif",
          gap: "12px",
        }}
      >
        {logoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" height={34} src={logoDataUrl} width={34} />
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
            fontSize: "27px",
            fontWeight: 600,
            letterSpacing: "-0.02em",
          }}
        >
          {displayTitle}
        </span>
      </div>

      {showEyebrow ? (
        <div
          style={{
            color: FAINT,
            fontFamily: "'Inter', sans-serif",
            fontSize: "13px",
            fontWeight: 600,
            letterSpacing: "0.18em",
            marginTop: "22px",
            textTransform: "uppercase",
          }}
        >
          {subtitle}
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          fontFamily: "'Instrument Serif', serif",
          fontSize: "72px",
          fontWeight: 400,
          justifyContent: "center",
          letterSpacing: "-0.01em",
          lineHeight: 1.04,
          marginTop: showEyebrow ? "14px" : "26px",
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
          fontFamily: "'Inter', sans-serif",
          fontSize: "23px",
          fontWeight: 400,
          lineHeight: 1.42,
          marginTop: "18px",
          maxWidth: "820px",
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

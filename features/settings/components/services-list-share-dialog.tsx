"use client";

/** Service share dialog: public inquiry link + QR download. */

import { QRCodeSVG } from "qrcode.react";
import { toast } from "@/components/shared/notify";
import {
  Download,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from "@/components/ui/responsive-overlay";
import { getBusinessPublicInquiryUrl } from "@/features/settings/utils";

export function ServiceShareDialog({
  settingsSlug,
  businessName,
  serviceSlug,
  serviceName,
  isDefault,
  open,
  onOpenChange,
}: {
  settingsSlug: string;
  businessName: string;
  serviceSlug: string;
  serviceName: string;
  isDefault: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isClient = typeof window !== "undefined";
  // The default service lives at the canonical business URL; the per-service
  // path only permanent-redirects there, so share the canonical link.
  const publicPath = isDefault
    ? getBusinessPublicInquiryUrl(settingsSlug)
    : getBusinessPublicInquiryUrl(settingsSlug, serviceSlug);
  const url = isClient
    ? new URL(publicPath, window.location.origin).toString()
    : "";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard.");
    } catch {
      toast.error("Failed to copy link.");
    }
  };

  const handleDownload = () => {
    const svgElement = document.getElementById(`qr-svg-${serviceSlug}`);
    if (!svgElement) return;

    const qrSize = 320;
    const paddingX = 48;
    const paddingTop = 56;
    const paddingBottom = 56;
    const textHeaderHeight = 90;
    const shadowMargin = 40;

    const cardWidth = qrSize + paddingX * 2;
    const cardHeight = qrSize + paddingTop + textHeaderHeight + paddingBottom;

    const finalWidth = cardWidth + shadowMargin * 2;
    const finalHeight = cardHeight + shadowMargin * 2;

    const svgData = new XMLSerializer().serializeToString(svgElement);
    const canvas = document.createElement("canvas");
    canvas.width = finalWidth;
    canvas.height = finalHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, finalWidth, finalHeight);

    ctx.shadowColor = "rgba(0, 0, 0, 0.08)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = "#ffffff";

    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(shadowMargin, shadowMargin, cardWidth, cardHeight, 32);
    } else {
      ctx.rect(shadowMargin, shadowMargin, cardWidth, cardHeight);
    }
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.strokeStyle = "#f3f4f6";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const centerX = finalWidth / 2;
    const cardStartY = shadowMargin + paddingTop;

    ctx.fillStyle = "#111827";
    ctx.font =
      "bold 28px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(businessName, centerX, cardStartY + 20);

    ctx.fillStyle = "#6B7280";
    ctx.font =
      "500 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(serviceName, centerX, cardStartY + 52);

    const img = new Image();
    img.onload = () => {
      const qrX = shadowMargin + paddingX;
      const qrY = cardStartY + textHeaderHeight;

      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      const logoBoxSize = 72;
      const logoX = qrX + (qrSize - logoBoxSize) / 2;
      const logoY = qrY + (qrSize - logoBoxSize) / 2;

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(logoX, logoY, logoBoxSize, logoBoxSize, 16);
      } else {
        ctx.rect(logoX, logoY, logoBoxSize, logoBoxSize);
      }
      ctx.fill();

      ctx.shadowColor = "rgba(0, 0, 0, 0.06)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.fill();

      const logoImg = new Image();
      logoImg.onload = () => {
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        const logoSize = 48;
        const imgX = logoX + (logoBoxSize - logoSize) / 2;
        const imgY = logoY + (logoBoxSize - logoSize) / 2;
        ctx.drawImage(logoImg, imgX, imgY, logoSize, logoSize);

        const pngFile = canvas.toDataURL("image/png");
        const downloadLink = document.createElement("a");
        downloadLink.download = `${serviceName.toLowerCase().replace(/\s+/g, "-")}-qr.png`;
        downloadLink.href = pngFile;
        downloadLink.click();
      };
      logoImg.src = "/logo.svg";
    };

    img.src =
      "data:image/svg+xml;base64," +
      btoa(unescape(encodeURIComponent(svgData)));
  };

  return (
    <ResponsiveOverlay open={open} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent className="sm:max-w-md">
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>Share service</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>
            Share this service link or scan the QR code.
          </ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody className="items-center gap-6">
          <div className="relative mx-auto flex items-center justify-center rounded-xl border border-border/70 bg-card p-4">
            <QRCodeSVG
              id={`qr-svg-${serviceSlug}`}
              value={url}
              size={200}
              level="H"
              imageSettings={{
                src: "/logo.svg",
                height: 44,
                width: 44,
                excavate: true,
              }}
            />
          </div>
          <div className="flex w-full items-center gap-2">
            <code className="block flex-1 truncate rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              {url}
            </code>
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={handleCopy}
            >
              Copy
            </Button>
          </div>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <Button variant="outline" type="button" onClick={handleDownload}>
            <Download data-icon="inline-start" />
            Download QR
          </Button>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  );
}


import type { ReactNode } from "react";
import { Facebook, Instagram, Linkedin, X } from "@thesvg/react";
import { ArrowUpRight, Mail, Phone, Share2 } from "lucide-react";

import {
  inquiryPageBusinessContactSocialMeta,
} from "@/features/inquiries/page-config";
import type { PublicInquiryBusiness } from "@/features/inquiries/types";
import { cn } from "@/lib/utils";

export function InquiryBusinessContact({
  business,
  centered = false,
}: {
  business: PublicInquiryBusiness;
  centered?: boolean;
}) {
  if (!business.inquiryPageConfig.showBusinessContact) {
    return null;
  }

  const contact = business.inquiryPageConfig.businessContact;

  if (!contact) {
    return null;
  }

  const socialLinks = getBusinessContactSocialLinks(contact.socialLinks);

  if (!contact.phone && !contact.email && !socialLinks.length) {
    return null;
  }

  return (
    <section
      className={cn(
        "border-t border-border/65 pt-10 pb-4",
        centered && "text-center",
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-3",
          centered && "mx-auto max-w-2xl items-center",
        )}
      >
        <div
          className={cn(
            "flex flex-wrap gap-x-5 gap-y-2.5",
            centered && "justify-center",
          )}
        >
          {contact.phone ? (
            <BusinessContactLink
              href={getPhoneHref(contact.phone)}
              icon={<Phone className="size-3.5" />}
              text={contact.phone}
            />
          ) : null}
          {contact.email ? (
            <BusinessContactLink
              href={`mailto:${contact.email}`}
              icon={<Mail className="size-3.5" />}
              text={contact.email}
            />
          ) : null}
          {socialLinks.map((socialLink) => (
            <BusinessContactLink
              key={socialLink.label}
              href={socialLink.href}
              icon={socialLink.icon}
              text={socialLink.label}
              external
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function BusinessContactLink({
  icon,
  text,
  href,
  external = false,
}: {
  icon: ReactNode;
  text: string;
  href?: string;
  external?: boolean;
}) {
  const content = (
    <div
      className={cn(
        "group inline-flex min-w-0 items-center gap-2 text-sm leading-6 text-muted-foreground transition-colors",
        href && "hover:text-foreground",
      )}
    >
      <span className="shrink-0 text-muted-foreground">{icon}</span>
      <span className="break-words text-foreground">{text}</span>
      {href && external ? (
        <ArrowUpRight className="size-3 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      ) : null}
    </div>
  );

  if (!href) {
    return content;
  }

  return (
    <a
      className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      href={href}
      rel={external ? "noreferrer" : undefined}
      target={external ? "_blank" : undefined}
    >
      {content}
    </a>
  );
}

function getBusinessContactSocialLinks(
  socialLinks: NonNullable<
    PublicInquiryBusiness["inquiryPageConfig"]["businessContact"]
  >["socialLinks"],
) {
  if (!socialLinks) {
    return [];
  }

  return Object.entries(socialLinks).flatMap(([key, value]) => {
    if (!value) {
      return [];
    }

    const socialMeta =
      inquiryPageBusinessContactSocialMeta[
        key as keyof typeof inquiryPageBusinessContactSocialMeta
      ];

    if (!socialMeta) {
      return [];
    }

    let BrandIcon = Share2;
    if (key === "facebook") BrandIcon = Facebook;
    else if (key === "instagram") BrandIcon = Instagram;
    else if (key === "twitterX") BrandIcon = X;
    else if (key === "linkedin") BrandIcon = Linkedin;

    return [
      {
        href: value,
        label: socialMeta.label,
        icon: <BrandIcon className="size-3.5" fill="currentColor" width={14} height={14} />,
      },
    ];
  });
}

function getPhoneHref(value: string) {
  const normalized = value.replace(/[^\d+]/g, "");
  return normalized ? `tel:${normalized}` : undefined;
}

import Link from "next/link";

import { AnimatedSuccessIcon } from "@/components/feedback/animated-success-icon";
import { Button } from "@/components/ui/button";
import type { PublicInquiryBusiness } from "@/features/inquiries/types";
import { getBusinessPublicInquiryUrl } from "@/features/settings/utils";

export function PublicInquiryReceivedFeedback({
  business,
}: {
  business: PublicInquiryBusiness;
}) {
  const formHref = getBusinessPublicInquiryUrl(
    business.slug,
    business.form.isDefault ? undefined : business.form.slug,
  );
  const customMessage = business.inquiryPageConfig.thankYouMessage;
  const defaultMessage = `${business.name} will review your inquiry and follow up with a quote via your preferred contact method. Keep an eye on your inbox.`;

  return (
    <main className="public-page flex min-h-[calc(100svh-3rem)] items-center justify-center">
      <section className="motion-card-enter mx-auto flex w-full max-w-lg flex-col items-center gap-6 text-center">
        <AnimatedSuccessIcon />
        <div className="motion-card-enter motion-delay-2 flex flex-col items-center gap-3">
          <h1 className="font-heading text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
            Inquiry received.
          </h1>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            {customMessage || defaultMessage}
          </p>
        </div>
        <div className="motion-card-enter motion-delay-3">
          <Button asChild size="lg">
            <Link href={formHref} prefetch={true}>
              Submit another inquiry
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}

/** Quote defaults settings body fallback. */

import { Skeleton } from "@/components/ui/skeleton";

/**
 * Body-only fallbacks for settings pages that render their real
 * <PageHeader /> synchronously and stream the form body via <Suspense>.
 *
 * These intentionally omit the page-header skeleton (which is what the
 * broader skeletons in `dashboard-settings-skeleton.tsx` include).
 */
import {
  StaticField,
  StaticSection,
  StaticSwitch,
} from "./settings-body-skeletons-shared";
/**
 * Static shell fallback for the quote defaults tab.
 *
 * Mirrors BusinessQuoteSettingsForm's real layout (max-w-xl, bare sections)
 * with real static copy. Only number inputs, textareas, and Switch controls
 * (which need DB values) render as skeletons. Copy duplicated from
 * business-quote-settings-form.tsx — keep in sync.
 */
export function BusinessQuoteDefaultsStaticFallback() {
  const switchRows = [
    {
      label: "Inquiry acknowledgment email",
      description: "Send customers a confirmation email when they submit an inquiry.",
    },
    {
      label: "AI draft quote on qualified inquiries",
      description:
        "Generate a draft quote automatically when an inquiry is qualified. Subject to the plan's AI usage limits.",
    },
    {
      label: "Auto-archive stale inquiries",
      description: "Archive open inquiries with no activity after the idle window below.",
    },
  ];

  return (
    <div
      className="mx-auto flex w-full max-w-xl flex-col gap-10"
      aria-hidden="true"
    >
      <StaticSection
        title="Quote defaults"
        description="These defaults apply to new quotes only. Existing quotes keep their stored values."
      >
        <div className="flex flex-col gap-5">
          <div className="grid gap-3">
            <span className="text-sm font-medium leading-[1.35] text-foreground">
              Default validity period
            </span>
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-24 rounded-md sm:h-8" />
              <span className="text-sm text-muted-foreground">days</span>
            </div>
            <span className="text-sm text-muted-foreground">
              How long new quotes stay valid before expiring (1–365 days).
            </span>
          </div>
          <StaticField
            label="Default quote notes"
            controlClassName="h-36 rounded-md"
          >
            <span className="text-sm text-muted-foreground">
              Automatically added to the notes section of every new quote. Customers
              see this on the public quote page.
            </span>
          </StaticField>
          <StaticField
            label="Default terms & conditions"
            controlClassName="h-36 rounded-md"
          >
            <span className="text-sm text-muted-foreground">
              Automatically included in the terms section of every new quote.
              Displayed below line items on the public quote page.
            </span>
          </StaticField>
        </div>
      </StaticSection>

      <StaticSection
        title="Inquiry handling"
        description="Automations that run as new inquiries arrive."
      >
        <div className="flex flex-col gap-5">
          {switchRows.map((row) => (
            <div
              className="flex items-center justify-between gap-4"
              key={row.label}
            >
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium leading-[1.35] text-foreground">
                  {row.label}
                </span>
                <span className="text-sm text-muted-foreground">
                  {row.description}
                </span>
              </div>
              <StaticSwitch />
            </div>
          ))}
          <div className="grid gap-3">
            <span className="text-sm font-medium leading-[1.35] text-foreground">
              Stale inquiry idle window
            </span>
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-24 rounded-md sm:h-8" />
              <span className="text-sm text-muted-foreground">days</span>
            </div>
            <span className="text-sm text-muted-foreground">
              Inquiries are archived when they receive no activity for this many
              days (1–365).
            </span>
          </div>
        </div>
      </StaticSection>

      <StaticSection
        title="Quote follow-ups"
        description="Automations that run after a quote is sent."
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium leading-[1.35] text-foreground">
                Follow up on viewed quotes
              </span>
              <span className="text-sm text-muted-foreground">
                Create a follow-up task when a customer views a quote but hasn&apos;t
                responded after the delay below.
              </span>
            </div>
            <StaticSwitch />
          </div>
          <div className="grid gap-3">
            <span className="text-sm font-medium leading-[1.35] text-foreground">
              Follow-up delay after view
            </span>
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-24 rounded-md sm:h-8" />
              <span className="text-sm text-muted-foreground">days</span>
            </div>
            <span className="text-sm text-muted-foreground">
              How long to wait after a quote is viewed before creating the
              follow-up task (1–90).
            </span>
          </div>
        </div>
      </StaticSection>
    </div>
  );
}

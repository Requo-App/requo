/** Assistant and email-template settings body fallbacks. */

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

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
 * Static shell fallback for the assistant (public chat) settings tab.
 *
 * Mirrors BusinessAgentSettingsForm's real layout (max-w-xl, bare sections)
 * with real static copy. Only the enable switch, tone selector, chat link,
 * and instructions textarea (which need DB values) render as skeletons. Copy
 * duplicated from business-agent-settings-form.tsx — keep in sync.
 */
export function BusinessAssistantStaticFallback() {
  return (
    <div
      className="mx-auto flex w-full max-w-xl min-w-0 flex-col gap-10"
      aria-hidden="true"
    >
      <StaticSection
        title="Public chat"
        description="A public link where customers can ask questions and share what they need. New inquiries land in your inbox."
      >
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border/70 px-4 py-3">
          <span className="min-w-0 text-sm text-foreground">
            Enable public chat
            <span className="block text-xs text-muted-foreground">
              Your chat link is live for customers.
            </span>
          </span>
          <StaticSwitch />
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-medium text-foreground">
            Tone of voice
          </span>
          <div className="inline-flex h-9 w-full max-w-xs gap-1 rounded-md border border-border/60 bg-muted/30 p-1 sm:h-8">
            {["Friendly", "Professional", "Casual"].map((tone, index) => (
              <span
                className={cn(
                  "flex flex-1 items-center justify-center rounded-md px-2.5 text-xs font-medium",
                  index === 0
                    ? "border border-border/50 bg-card text-foreground shadow-xs"
                    : "text-muted-foreground",
                )}
                key={tone}
              >
                {tone}
              </span>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            How your public chat sounds to customers.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="control-surface flex h-9 items-center justify-between gap-2 rounded-md border px-3 sm:h-8">
            <Skeleton className="h-3 w-40 rounded-md" />
            <Skeleton className="size-7 shrink-0 rounded-md" />
          </div>
          <p className="text-sm text-muted-foreground">
            Share this link anywhere customers reach you.
          </p>
        </div>
      </StaticSection>

      <StaticSection
        title="Business instructions"
        description="Appended to every AI reply, for both your public chat and your assistant. Describe the work you take on, how you price it, and what to avoid promising."
      >
        <div className="grid gap-3">
          <Skeleton className="h-32 rounded-md" />
          <Skeleton className="h-4 w-28 rounded-md" />
        </div>
      </StaticSection>
    </div>
  );
}

/**
 * Static shell fallback for the email templates settings page.
 *
 * The template tab bar, kind title/description, subject label, merge-tag
 * labels, and canvas headings are static config — they paint instantly. Only
 * the subject input, canvas blocks, and inspector (which need DB values)
 * render as skeletons. Assumes the default Quote tab; kind labels come from
 * the static email-templates module.
 */
export function BusinessEmailTemplateStaticFallback({
  kindLabel,
  kindDescription,
  mergeTags,
}: {
  kindLabel: string;
  kindDescription: string;
  mergeTags: ReadonlyArray<{ tag: string; label: string }>;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-6" aria-hidden="true">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">
          {kindLabel}
        </h2>
        <p className="text-sm font-semibold tracking-tight text-foreground">
          {kindDescription}
        </p>
      </div>

      <div className="flex w-full max-w-xl flex-col gap-5">
        <StaticField label="Subject line" />
        <div className="grid gap-3">
          <span className="text-sm font-medium leading-[1.35] text-foreground">
            Available merge tags
          </span>
          <p className="text-sm leading-7 text-muted-foreground">
            {mergeTags.map((tag, index) => (
              <span key={tag.tag}>
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
                  {tag.tag}
                </code>
                <span className="text-xs"> ({tag.label})</span>
                {index < mergeTags.length - 1 ? ", " : ""}
              </span>
            ))}
          </p>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-foreground">Email content</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          This is your actual email. Click a block to edit it in the inspector,
          drag blocks to reorder, hide blocks to skip them without deleting.
        </p>
      </div>

      <div className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,640px)_320px] lg:justify-center">
        <div className="mx-auto w-full max-w-[640px] min-w-0 space-y-3 lg:mx-0">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
        <div className="mx-auto w-full max-w-[640px] min-w-0 lg:mx-0 lg:w-[320px] lg:max-w-none">
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

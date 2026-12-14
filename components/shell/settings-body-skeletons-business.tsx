/** Business settings body fallbacks: general profile and notifications. */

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
 * Static shell fallback for the Business profile (general) settings page.
 *
 * Mirrors BusinessSettingsForm's real layout (max-w-xl, bare sections, no
 * cards) with real static copy — section titles, descriptions, and field
 * labels paint instantly like (main) PageHeader titles. Only the controls
 * that need DB values (logo, inputs, selects) render as skeletons.
 */
export function BusinessGeneralSettingsStaticFallback() {
  return (
    <div
      className="mx-auto flex w-full max-w-xl flex-col gap-10"
      aria-hidden="true"
    >
      <StaticSection title="Picture">
        <div className="flex items-start gap-4">
          <Skeleton className="size-20 shrink-0 rounded-xl" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-9 w-24 rounded-md sm:h-8" />
            <Skeleton className="h-9 w-24 rounded-md sm:h-8" />
          </div>
        </div>
      </StaticSection>

      <StaticSection title="Name" description="Name of your business.">
        <StaticField label="Name" />
      </StaticSection>

      <StaticSection
        title="Business website"
        description="Link customers to your site from quotes and your public page."
      >
        <StaticField label="Website" />
      </StaticSection>

      <StaticSection
        title="Contact"
        description="Use the same reply address customers recognize."
      >
        <StaticField label="Contact email" />
      </StaticSection>

      <StaticSection
        title="Public address"
        description="Customers use this address to reach your inquiry pages."
      >
        <StaticField label="Public slug">
          <Skeleton className="h-4 w-48 rounded-md" />
        </StaticField>
      </StaticSection>

      <StaticSection
        title="Business summary"
        description="Keep this short so public inquiry pages stay easy to scan."
      >
        <StaticField label="Short description" controlClassName="h-24 rounded-md" />
      </StaticSection>

      <StaticSection
        title="Regional defaults"
        description="Applied to new quotes and pricing entries. Existing quotes keep their original currency."
      >
        <div className="flex flex-col gap-5">
          <StaticField label="Country" />
          <StaticField label="Default currency" />
        </div>
      </StaticSection>

      <StaticSection
        title="Danger zone"
        description="Archive or permanently delete this business."
      >
        <Skeleton className="h-9 w-36 rounded-md sm:h-8" />
      </StaticSection>
    </div>
  );
}

/**
 * Static shell fallback for the notifications settings page.
 *
 * Mirrors BusinessNotificationSettingsForm's real layout (max-w-xl, bare
 * sections) with real static copy — section titles, descriptions, and every
 * toggle label/description paint instantly. Only the Switch controls (which
 * need DB values) render as skeletons. Toggle copy is duplicated from
 * business-notification-settings-form.tsx — keep in sync.
 */
export function BusinessNotificationSettingsStaticFallback() {
  const inAppToggles = [
    { label: "New inquiry received", description: "A customer submits an inquiry form." },
    { label: "Follow-up reminder", description: "An inquiry hasn't had a response in a while." },
    { label: "Quote sent", description: "A quote is sent to a customer." },
    { label: "Quote response", description: "A customer accepts or declines a quote." },
    { label: "Quote expiring", description: "A sent quote is about to expire." },
    { label: "Member invite response", description: "A team member accepts or declines an invite." },
  ];
  const pushToggles = [
    { label: "New inquiry received", description: "A customer submits an inquiry form." },
    { label: "Quote sent", description: "A quote is sent to a customer." },
    { label: "Quote response", description: "A customer accepts or declines a quote." },
    { label: "Member invite response", description: "A team member accepts or declines an invite." },
  ];

  return (
    <div
      className="mx-auto flex w-full max-w-xl flex-col gap-10"
      aria-hidden="true"
    >
      <StaticSection
        title="In-app notifications"
        description="Shown in the notification bell on your dashboard."
      >
        <div className="flex flex-col gap-5">
          {inAppToggles.map((toggle) => (
            <div
              className="flex items-center justify-between gap-4"
              key={`inapp-${toggle.label}`}
            >
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium leading-[1.35] text-foreground">
                  {toggle.label}
                </span>
                <span className="text-sm text-muted-foreground">
                  {toggle.description}
                </span>
              </div>
              <StaticSwitch />
            </div>
          ))}
        </div>
      </StaticSection>

      <StaticSection
        title="Push notifications"
        description="Sent to browsers where you've enabled push notifications."
      >
        <div className="flex flex-col gap-5">
          {pushToggles.map((toggle) => (
            <div
              className="flex items-center justify-between gap-4"
              key={`push-${toggle.label}`}
            >
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium leading-[1.35] text-foreground">
                  {toggle.label}
                </span>
                <span className="text-sm text-muted-foreground">
                  {toggle.description}
                </span>
              </div>
              <StaticSwitch />
            </div>
          ))}
        </div>
      </StaticSection>
    </div>
  );
}



/**
 * Body-only fallbacks for settings pages that render their real
 * <PageHeader /> synchronously and stream the form body via <Suspense>.
 *
 * These intentionally omit the page-header skeleton (which is what the
 * broader skeletons in `dashboard-settings-skeleton.tsx` include).
 */

export { BusinessGeneralSettingsStaticFallback, BusinessNotificationSettingsStaticFallback } from "./settings-body-skeletons-business";
export { BusinessQuoteDefaultsStaticFallback } from "./settings-body-skeletons-quotes";
export { BusinessAssistantStaticFallback, BusinessEmailTemplateStaticFallback } from "./settings-body-skeletons-ai-email";
export { SettingsCollectionBodySkeleton, ManagerBodySkeleton, BillingStatusStaticFallback } from "./settings-body-skeletons-collections";

/**
 * Admin quote detail sections (barrel). Route pages stream each section
 * behind its own Suspense boundary; implementations live in
 * `admin-quote-detail-*.tsx` slices.
 */

export { AdminQuoteHeaderSection } from "./admin-quote-detail-header";
export { AdminQuoteDeliverySection } from "./admin-quote-detail-delivery";
export { AdminQuoteAmountsSection } from "./admin-quote-detail-amounts";
export { AdminQuoteItemsSection } from "./admin-quote-detail-items";
export {
  AdminQuoteRevisionRequestsSection,
  AdminQuoteVersionsSection,
} from "./admin-quote-detail-history";
export { AdminQuoteMetaSidebar } from "./admin-quote-detail-meta";

/**
 * Assistant Queries
 *
 * Database query functions for assistant tools.
 * All queries are business-scoped.
 */

export {
  getInquiryStatsQuery,
  searchInquiriesQuery,
} from "./queries-inquiries";
export {
  getQuoteStatsQuery,
  searchQuotesQuery,
} from "./queries-quotes";
export { searchCustomersQuery } from "./queries-customers";

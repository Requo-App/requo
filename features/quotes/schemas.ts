/**
 * Quote schemas (barrel). Every quote server action, public route, and
 * editor form validates through these schemas; input types are derived
 * with `z.infer` alongside them. Implementations live in
 * `schemas-*.ts` slices.
 */

export {
  quoteIdSchema,
  quoteListFiltersSchema,
  quotePublicRouteParamsSchema,
  quotePublicTokenSchema,
  quoteRouteParamsSchema,
} from "./schemas-filters";
export {
  quoteEditorSchema,
  type QuoteEditorInput,
} from "./schemas-editor";
export {
  publicQuoteResponseSchema,
  publicQuoteRevisionRequestSchema,
  quoteAcceptanceValidationMessages,
} from "./schemas-public";

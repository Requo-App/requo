/**
 * Business settings updates (barrel): general, quote, email-template,
 * notification, and agent settings.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface. Implementations live in
 * `mutations-business-*.ts` slices.
 */

export { updateBusinessSettings } from "./mutations-business-general";
export { updateBusinessQuoteSettings } from "./mutations-business-quote";
export { updateBusinessEmailTemplateSettings } from "./mutations-business-email";
export { updateBusinessNotificationSettings } from "./mutations-business-notification";
export { updateBusinessAgentSettings } from "./mutations-business-agent";
export type { UpdateBusinessSettingsResult } from "./mutations-business-shared";

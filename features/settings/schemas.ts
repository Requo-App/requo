

export {
  businessGeneralSettingsSchema,
  businessNotificationSettingsSchema,
  businessQuoteSettingsSchema,
  type BusinessGeneralSettingsInput,
  type BusinessNotificationSettingsInput,
  type BusinessQuoteSettingsInput,
} from "./schemas-business";
export {
  businessEmailTemplateSettingsSchema,
  businessInvoiceEmailTemplateSettingsSchema,
  businessQuoteFollowUpTemplateSettingsSchema,
  emailTemplateKindSchema,
  getEmailTemplateSettingsSchemaForKind,
  type BusinessEmailTemplateSettingsInput,
} from "./schemas-email-templates";
export {
  businessAgentSettingsSchema,
  serviceCreateSchema,
  servicePageSettingsSchema,
  servicePresetSchema,
  serviceSettingsSchema,
  serviceTargetSchema,
  type BusinessAgentSettingsInput,
  type ServiceCreateInput,
  type ServicePageSettingsInput,
  type ServicePresetInput,
  type ServiceSettingsInput,
} from "./schemas-services";

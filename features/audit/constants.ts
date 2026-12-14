import {
  auditActionLabels,
  auditEntityTypes,
  type AuditAction,
  type AuditEntityType,
} from "@/features/audit/types";

export const businessAuditPageSize = 25;

export const auditEntityLabels: Record<AuditEntityType, string> = {
  request: "Request",
  quote: "Quote",
  business: "Business",
  member: "Member",
  subscription: "Subscription",
  account: "Account",
  invoice: "Invoice",
  payment: "Payment",
};

export const auditEntityOptions = auditEntityTypes.map((value) => ({
  value,
  label: auditEntityLabels[value],
}));

export const auditActionOptions = Object.entries(auditActionLabels).map(
  ([value, label]) => ({
    value: value as AuditAction,
    label,
  }),
);

export function getAuditActionLabel(action: AuditAction) {
  return Object.hasOwn(auditActionLabels, action)
    ? auditActionLabels[action]
    : action;
}

export function getAuditEntityLabel(entityType: AuditEntityType) {
  return Object.hasOwn(auditEntityLabels, entityType)
    ? auditEntityLabels[entityType]
    : entityType;
}

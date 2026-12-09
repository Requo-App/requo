/**
 * Stored-config normalization entry points: legacy field stripping,
 * schema-validated reads, and submitted-field projections/displays.
 */

import type {
  InquiryFieldKind,
  InquiryFormConfig,
  InquirySubmittedFieldSnapshot,
  InquirySubmittedFieldSnapshotField,
} from "./form-config-types";
import {
  inquiryContactFieldKeys,
  inquiryProjectSystemFieldKeys,
} from "./form-config-types";
import {
  normalizeInquiryFormConfigValue,
  normalizeInquirySubmittedFieldSnapshotValue,
  inquiryFormConfigSchema,
  inquirySubmittedFieldSnapshotSchema,
} from "./form-config-schemas";
import {
  createInquiryFormConfigDefaults,
  normalizeLegacyContactFieldLabel,
  type CreateInquiryFormConfigDefaultsInput,
} from "./form-config-defaults";
function stripLegacyServiceCategoryField(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const record = value as { projectFields?: unknown };

  if (!Array.isArray(record.projectFields)) {
    return value;
  }

  return {
    ...record,
    projectFields: record.projectFields.filter((field) => {
      if (!field || typeof field !== "object" || Array.isArray(field)) {
        return true;
      }

      const candidate = field as { kind?: unknown; key?: unknown; id?: unknown };

      if (candidate.kind === "system" && candidate.key === "serviceCategory") {
        return false;
      }

      if (candidate.id === "serviceCategory") {
        return false;
      }

      return true;
    }),
  };
}

/**
 * Custom field ids removed from the starter templates because they duplicated
 * the required `details` brief or asked a redundant question next to the
 * direct file upload. Persisted configs that still carry them are cleaned on
 * read so existing businesses stop showing the old fields. Historical inquiry
 * answers are unaffected (they live in snapshot rows, not the form config).
 */
const removedLegacyCustomFieldIds = new Set([
  "deliverables",
  "goal",
  "reference-materials-ready",
]);

function stripRemovedLegacyCustomFields(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const record = value as { projectFields?: unknown };

  if (!Array.isArray(record.projectFields)) {
    return value;
  }

  return {
    ...record,
    projectFields: record.projectFields.filter((field) => {
      if (!field || typeof field !== "object" || Array.isArray(field)) {
        return true;
      }

      const candidate = field as { kind?: unknown; id?: unknown };

      if (
        candidate.kind === "custom" &&
        typeof candidate.id === "string" &&
        removedLegacyCustomFieldIds.has(candidate.id)
      ) {
        return false;
      }

      return true;
    }),
  };
}

export function getNormalizedInquiryFormConfig(
  value: unknown,
  defaults?: CreateInquiryFormConfigDefaultsInput,
) {
  const fallback = createInquiryFormConfigDefaults(defaults);
  const normalizedValue = stripRemovedLegacyCustomFields(
    stripLegacyServiceCategoryField(
      normalizeInquiryFormConfigValue(value, fallback.businessType),
    ),
  );
  const parsed = inquiryFormConfigSchema.safeParse(normalizedValue);

  if (!parsed.success) {
    return fallback;
  }

  return {
    ...parsed.data,
    groupLabels: {
      ...fallback.groupLabels,
      ...(parsed.data.groupLabels ?? {}),
    },
    contactFields: {
      customerName: normalizeLegacyContactFieldLabel(
        parsed.data.contactFields.customerName,
      ),
      email: parsed.data.contactFields.email
        ? normalizeLegacyContactFieldLabel(parsed.data.contactFields.email)
        : { label: "Email", placeholder: "you@example.com", enabled: true, required: true },
      preferredContact: normalizeLegacyContactFieldLabel(
        parsed.data.contactFields.preferredContact,
      ),
    },
  } satisfies InquiryFormConfig;
}

export function getNormalizedInquirySubmittedFieldSnapshot(value: unknown) {
  const parsed = inquirySubmittedFieldSnapshotSchema.safeParse(
    normalizeInquirySubmittedFieldSnapshotValue(value),
  );

  if (!parsed.success) {
    return null;
  }

  return parsed.data;
}

export function getInquirySubmittedFieldValueDisplay(
  value: string | string[] | boolean | null,
) {
  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : "Not provided";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "string") {
    return value.trim() || "Not provided";
  }

  return "Not provided";
}

function resolveFieldKind(field: InquirySubmittedFieldSnapshotField): InquiryFieldKind {
  if (field.fieldKind) {
    return field.fieldKind;
  }

  if ((inquiryContactFieldKeys as readonly string[]).includes(field.id)) {
    return "contact";
  }

  if ((inquiryProjectSystemFieldKeys as readonly string[]).includes(field.id)) {
    return "system";
  }

  // Legacy snapshots may still carry a serviceCategory field.
  if (field.id === "serviceCategory") {
    return "system";
  }

  return "custom";
}

/**
 * @deprecated Use `getCustomSubmittedFields()` instead.
 */
export function getAdditionalInquirySubmittedFields(
  snapshot: InquirySubmittedFieldSnapshot | null | undefined,
) {
  return getCustomSubmittedFields(snapshot);
}

/** Custom fields from the submitted snapshot. Displayed under "Additional Details". */
export function getCustomSubmittedFields(
  snapshot: InquirySubmittedFieldSnapshot | null | undefined,
) {
  if (!snapshot) {
    return [];
  }

  return snapshot.fields.filter((field) => resolveFieldKind(field) === "custom");
}

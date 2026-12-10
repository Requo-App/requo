/** Admin action input schemas: user/business mutations, impersonation, roles, password confirmation. */
/**
 * Admin console input schemas.
 *
 * Every server action and server-side list query under `features/admin/**`
 * validates its input through one of these schemas. The schemas are also
 * used to derive TypeScript input types.
 */

import { z } from "zod";

import {
  adminConfirmTokenSchema,
  adminIdSchema,
  paidPlanSchema,
} from "./schemas-shared";
/* ── User management mutations ───────────────────────────────────────────── */

export const adminForceVerifyEmailSchema = z
  .object({
    targetUserId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

/**
 * Retry a failed transactional email after the provider recovers. The
 * outbox row is the source of truth for recipients/body, so the admin
 * only identifies the row and confirms their password.
 */
export const adminRetryEmailSchema = z
  .object({
    emailId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminRevokeAllSessionsSchema = z
  .object({
    targetUserId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminSuspendUserSchema = z
  .object({
    targetUserId: adminIdSchema,
    reason: z
      .string()
      .trim()
      .max(500, "Suspension reasons must be 500 characters or fewer.")
      .optional(),
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminUnsuspendUserSchema = z
  .object({
    targetUserId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminDeleteUserSchema = z
  .object({
    targetUserId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

/* ── Subscription override mutations ─────────────────────────────────────── */

export const adminManualPlanOverrideSchema = z
  .object({
    userId: adminIdSchema,
    plan: paidPlanSchema,
    reason: z
      .string()
      .trim()
      .max(500, "Override reasons must be 500 characters or fewer.")
      .optional(),
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

/* ── Business lifecycle mutations ────────────────────────────────────────── */

export const adminArchiveBusinessSchema = z
  .object({
    businessId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminRestoreBusinessSchema = z
  .object({
    businessId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminDeleteBusinessSchema = z
  .object({
    businessId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

/* ── Business subscription mutations (business-scoped) ───────────────────── */

export const adminOverridePlanTierSchema = z
  .object({
    businessId: adminIdSchema,
    plan: paidPlanSchema,
    reason: z
      .string()
      .trim()
      .max(500, "Override reasons must be 500 characters or fewer.")
      .optional(),
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminCancelBusinessSubscriptionSchema = z
  .object({
    businessId: adminIdSchema,
    reason: z
      .string()
      .trim()
      .max(500, "Cancellation reasons must be 500 characters or fewer.")
      .optional(),
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

/* ── Impersonation ───────────────────────────────────────────────────────── */

export const adminStartImpersonationSchema = z
  .object({
    targetUserId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

/* ── Role management ────────────────────────────────────────────────────── */

export const adminPromoteUserSchema = z
  .object({
    targetUserId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

export const adminDemoteUserSchema = z
  .object({
    targetUserId: adminIdSchema,
    confirmToken: adminConfirmTokenSchema,
  })
  .strict();

/* ── Password re-confirmation ────────────────────────────────────────────── */

export const adminPasswordConfirmSchema = z
  .object({
    password: z
      .string()
      .min(1, "Enter your password.")
      .max(512, "That password is too long."),
  })
  .strict();

export type AdminForceVerifyEmailInput = z.infer<
  typeof adminForceVerifyEmailSchema
>;
export type AdminRetryEmailInput = z.infer<typeof adminRetryEmailSchema>;
export type AdminRevokeAllSessionsInput = z.infer<
  typeof adminRevokeAllSessionsSchema
>;
export type AdminSuspendUserInput = z.infer<typeof adminSuspendUserSchema>;
export type AdminUnsuspendUserInput = z.infer<typeof adminUnsuspendUserSchema>;
export type AdminDeleteUserInput = z.infer<typeof adminDeleteUserSchema>;
export type AdminManualPlanOverrideInput = z.infer<
  typeof adminManualPlanOverrideSchema
>;
export type AdminArchiveBusinessInput = z.infer<
  typeof adminArchiveBusinessSchema
>;
export type AdminRestoreBusinessInput = z.infer<
  typeof adminRestoreBusinessSchema
>;
export type AdminDeleteBusinessInput = z.infer<
  typeof adminDeleteBusinessSchema
>;
export type AdminOverridePlanTierInput = z.infer<
  typeof adminOverridePlanTierSchema
>;
export type AdminCancelBusinessSubscriptionInput = z.infer<
  typeof adminCancelBusinessSubscriptionSchema
>;
export type AdminStartImpersonationInput = z.infer<
  typeof adminStartImpersonationSchema
>;
export type AdminPromoteUserInput = z.infer<typeof adminPromoteUserSchema>;
export type AdminDemoteUserInput = z.infer<typeof adminDemoteUserSchema>;

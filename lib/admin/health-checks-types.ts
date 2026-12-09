/** Shared types for admin health checks and the configuration matrix. */

export type AdminHealthCheckStatus = "pass" | "fail" | "warn" | "skip";

export type AdminHealthCheckCategory =
  | "core"
  | "email"
  | "ai"
  | "jobs"
  | "cache"
  | "billing"
  | "push";

export type AdminHealthCheckResult = {
  name: string;
  status: AdminHealthCheckStatus;
  message?: string;
  duration?: number;
  hint?: string;
  category: AdminHealthCheckCategory;
};

export type AdminHealthReport = {
  results: AdminHealthCheckResult[];
  totalDuration: number;
  environment: string;
  critical: number;
  warnings: number;
  healthy: number;
};

export type AdminHealthSummary = {
  critical: number;
  warnings: number;
  healthy: number;
  byCategory: Record<
    AdminHealthCheckCategory,
    AdminHealthCheckStatus | "mixed"
  >;
  checkedAt: Date;
};

export type AdminConfigMatrixRow = {
  integration: string;
  configured: boolean;
  notes: string;
};

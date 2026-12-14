/** Admin user toolbar shared prop and confirmation types. */

export type AdminUserToolbarProps = {
  targetUserId: string;
  targetEmail: string;
  targetIsSuspended: boolean;
  targetEmailVerified: boolean;
  targetIsAdmin: boolean;
  /**
   * Whether demoting the target is allowed (false when the target is
   * the last remaining admin). Passed from the server after a count
   * check so the button can be disabled preemptively.
   */
  canDemoteTarget: boolean;
  /** Acting admin's id, for the self-target guard. */
  adminUserId: string;
};

export type InputModal = "suspend" | null;

export type PendingConfirm = {
  kind:
    | "verify"
    | "revoke"
    | "suspend"
    | "unsuspend"
    | "promote"
    | "demote"
    | "impersonate"
    | "delete";
  label: string;
  description?: string;
  confirmLabel: string;
  reason?: string;
};

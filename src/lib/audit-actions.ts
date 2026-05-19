// Canonical audit-action names. Every privileged path in the mock backend
// (and, eventually, the real backend) uses these constants when calling
// appendAuditLog. The audit-log UI uses AUDIT_ACTION_LABEL to render a
// human-readable form and the AUDIT_ACTION_OPTIONS list to populate the
// filter dropdown.

export const AUDIT_ACTIONS = {
  AGENT_SIGNED_IN: "agent_signed_in",
  AGENT_SIGNED_OUT: "agent_signed_out",
  AGENT_KYC_SUBMITTED: "agent_kyc_submitted",
  AGENT_ACCEPTED_INVITE: "agent_accepted_invite",
  ADMIN_SIGNED_IN: "admin_signed_in",
  ADMIN_SIGNED_OUT: "admin_signed_out",
  ADMIN_KYC_APPROVED: "admin_kyc_approved",
  ADMIN_KYC_REJECTED: "admin_kyc_rejected",
  ADMIN_BLOCKED_AGENT: "admin_blocked_agent",
  ADMIN_UNBLOCKED_AGENT: "admin_unblocked_agent",
  ADMIN_ADJUSTED_FLOAT: "admin_adjusted_float",
  ADMIN_INVITED_AGENT: "admin_invited_agent",
  ADMIN_INVITED_ADMIN: "admin_invited_admin",
  ADMIN_DELETED_ADMIN: "admin_deleted_admin",
  TRANSACTION_CREATED: "transaction_created",
  TRANSACTION_FAILED: "transaction_failed",
  PASSWORD_CHANGED: "password_changed",
  PASSWORD_RESET: "password_reset",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export const AUDIT_ACTION_LABEL: Record<string, string> = {
  [AUDIT_ACTIONS.AGENT_SIGNED_IN]: "Agent signed in",
  [AUDIT_ACTIONS.AGENT_SIGNED_OUT]: "Agent signed out",
  [AUDIT_ACTIONS.AGENT_KYC_SUBMITTED]: "KYC submitted",
  [AUDIT_ACTIONS.AGENT_ACCEPTED_INVITE]: "Agent accepted invite",
  [AUDIT_ACTIONS.ADMIN_SIGNED_IN]: "Admin signed in",
  [AUDIT_ACTIONS.ADMIN_SIGNED_OUT]: "Admin signed out",
  [AUDIT_ACTIONS.ADMIN_KYC_APPROVED]: "KYC approved",
  [AUDIT_ACTIONS.ADMIN_KYC_REJECTED]: "KYC rejected",
  [AUDIT_ACTIONS.ADMIN_BLOCKED_AGENT]: "Agent blocked",
  [AUDIT_ACTIONS.ADMIN_UNBLOCKED_AGENT]: "Agent unblocked",
  [AUDIT_ACTIONS.ADMIN_ADJUSTED_FLOAT]: "Float adjusted",
  [AUDIT_ACTIONS.ADMIN_INVITED_AGENT]: "Agent invited",
  [AUDIT_ACTIONS.ADMIN_INVITED_ADMIN]: "Admin invited",
  [AUDIT_ACTIONS.ADMIN_DELETED_ADMIN]: "Admin deleted",
  [AUDIT_ACTIONS.TRANSACTION_CREATED]: "Transaction created",
  [AUDIT_ACTIONS.TRANSACTION_FAILED]: "Transaction failed",
  [AUDIT_ACTIONS.PASSWORD_CHANGED]: "Password changed",
  [AUDIT_ACTIONS.PASSWORD_RESET]: "Password reset",
};

export function labelForAuditAction(action: string): string {
  return AUDIT_ACTION_LABEL[action] ?? action;
}

// Options used by the audit-log filter dropdown. Order is deliberate —
// most-used actions on top.
export const AUDIT_ACTION_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: AUDIT_ACTIONS.TRANSACTION_CREATED, label: "Transaction created" },
  { value: AUDIT_ACTIONS.TRANSACTION_FAILED, label: "Transaction failed" },
  { value: AUDIT_ACTIONS.AGENT_SIGNED_IN, label: "Agent signed in" },
  { value: AUDIT_ACTIONS.AGENT_SIGNED_OUT, label: "Agent signed out" },
  { value: AUDIT_ACTIONS.AGENT_KYC_SUBMITTED, label: "KYC submitted" },
  { value: AUDIT_ACTIONS.ADMIN_KYC_APPROVED, label: "KYC approved" },
  { value: AUDIT_ACTIONS.ADMIN_KYC_REJECTED, label: "KYC rejected" },
  { value: AUDIT_ACTIONS.ADMIN_BLOCKED_AGENT, label: "Agent blocked" },
  { value: AUDIT_ACTIONS.ADMIN_UNBLOCKED_AGENT, label: "Agent unblocked" },
  { value: AUDIT_ACTIONS.ADMIN_ADJUSTED_FLOAT, label: "Float adjusted" },
  { value: AUDIT_ACTIONS.ADMIN_INVITED_AGENT, label: "Agent invited" },
  { value: AUDIT_ACTIONS.ADMIN_INVITED_ADMIN, label: "Admin invited" },
];

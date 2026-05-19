// Pulled out of auth.store.ts so middleware (Edge runtime) can import the
// constant + helpers without dragging in zustand + persist. The auth store
// and the middleware both reference this single source of truth.

import type { KycStatus, Role } from "@/types";

export const AUTH_HINT_COOKIE = "lyfe.auth.hint";

// The cookie is a routing hint, not a credential. Format:
//   "super_admin"
//   "agent:<kyc_status>"      (kyc_status ∈ approved | pending | rejected)
// Anything else is treated as "no session".
export type RoleHint =
  | { role: "super_admin" }
  | { role: "agent"; kycStatus: KycStatus };

const KYC_STATUSES: ReadonlyArray<KycStatus> = [
  "approved",
  "pending",
  "rejected",
];
const isKycStatus = (v: string): v is KycStatus =>
  (KYC_STATUSES as ReadonlyArray<string>).includes(v);

export function encodeRoleHint(input: {
  role: Role;
  kycStatus?: KycStatus;
}): string {
  if (input.role === "super_admin") return "super_admin";
  // Agents always have a kycStatus on User, but default to pending defensively
  // so middleware doesn't grant access to /dashboard on missing data.
  const kyc = input.kycStatus ?? "pending";
  return `agent:${kyc}`;
}

export function decodeRoleHint(raw: string | undefined): RoleHint | null {
  if (!raw) return null;
  if (raw === "super_admin") return { role: "super_admin" };
  const m = /^agent:(approved|pending|rejected)$/.exec(raw);
  if (m && isKycStatus(m[1])) {
    return { role: "agent", kycStatus: m[1] };
  }
  return null;
}

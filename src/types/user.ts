import type { KycStatus } from "./kyc";

export type Role = "super_admin" | "agent";
export type AgentStatus = "active" | "blocked";

interface BaseUser {
  id: string;
  email: string;
  phone: string;
  countryCode: string;
  role: Role;
  createdAt: string;
}

export interface Admin extends BaseUser {
  role: "super_admin";
  name: string;
  // Admin id of whoever issued the invite that created this admin. Absent
  // on the seeded root admin (it predates the invite flow).
  createdBy?: string;
  // Stamped on every successful sign-in. Optional for newly-created
  // admins who haven't signed in yet.
  lastLoginAt?: string;
}

export interface Agent extends BaseUser {
  role: "agent";
  fullName: string;
  agencyName: string;
  agencyAddress: string;
  status: AgentStatus;
  kycStatus: KycStatus;
  floatBalance: number; // minor units, denominated in GMD
  updatedAt: string;
}

// Discriminated union — narrow with `user.role === "agent"` or `"super_admin"`.
export type User = Admin | Agent;

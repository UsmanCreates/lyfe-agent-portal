import type {
  Admin,
  AdminOverview,
  AuditLogEntry,
  Invite,
  KycSubmission,
  Paginated,
  Role,
} from "@/types";

import { apiClient } from "./client";

export interface ListAuditLogParams {
  page?: number;
  pageSize?: number;
  // Legacy alternative to page/pageSize — kept for the agent-detail panel
  // that uses limit/offset already.
  limit?: number;
  offset?: number;
  actorId?: string;
  targetId?: string;
  actorRole?: Role;
  // Action filter — passed as comma-joined string on the wire.
  actions?: ReadonlyArray<string>;
  from?: string;
  to?: string;
  search?: string;
}

export async function listAuditLog(
  params: ListAuditLogParams = {},
): Promise<Paginated<AuditLogEntry>> {
  const { data } = await apiClient.get<Paginated<AuditLogEntry>>(
    "/admin/audit-log",
    {
      params: {
        ...params,
        actions: params.actions?.length ? params.actions.join(",") : undefined,
      },
    },
  );
  return data;
}

export async function listAdmins(): Promise<Paginated<Admin>> {
  const { data } = await apiClient.get<Paginated<Admin>>("/admin/admins");
  return data;
}

// Creates the admin record immediately and returns both the new admin and
// the invite token they'll use to set their password.
export interface CreateAdminInput {
  name: string;
  email: string;
  phone: string;
  countryCode?: string;
}
export interface CreatedAdminResponse {
  admin: Admin;
  invite: Invite;
}
export async function createAdmin(
  input: CreateAdminInput,
): Promise<CreatedAdminResponse> {
  const { data } = await apiClient.post<CreatedAdminResponse>(
    "/admin/admins",
    input,
  );
  return data;
}

export async function deleteAdmin(id: string): Promise<void> {
  await apiClient.delete(`/admin/admins/${encodeURIComponent(id)}`);
}

// Optional `agencyName` is a hint for the audit log. The agent picks the
// canonical agency name when they accept the invite.
export async function createAgentInvite(input: {
  email: string;
  agencyName?: string;
}): Promise<Invite> {
  const { data } = await apiClient.post<Invite>(
    "/admin/agents/invite",
    input,
  );
  return data;
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const { data } = await apiClient.get<AdminOverview>("/admin/overview");
  return data;
}

// Fetches the KYC submission tied to a specific agent. Returns null when
// the agent hasn't submitted one yet (mirrors the agent-side helper).
export async function getAgentKyc(
  agentId: string,
): Promise<KycSubmission | null> {
  try {
    const { data } = await apiClient.get<KycSubmission>(
      `/admin/agents/${encodeURIComponent(agentId)}/kyc`,
    );
    return data;
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "status" in err &&
      (err as { status?: number }).status === 404
    ) {
      return null;
    }
    throw err;
  }
}

import type { Agent, AgentStatus, KycStatus, Paginated } from "@/types";

import { apiClient } from "./client";

export async function getMyAgent(): Promise<Agent> {
  const { data } = await apiClient.get<Agent>("/agents/me");
  return data;
}

export async function updateMyProfile(input: {
  fullName?: string;
  agencyName?: string;
  agencyAddress?: string;
  phone?: string;
  email?: string;
}): Promise<Agent> {
  const { data } = await apiClient.patch<Agent>("/agents/me", input);
  return data;
}

export interface ListAgentsParams {
  q?: string;
  status?: AgentStatus;
  kyc?: KycStatus;
}

export async function listAgents(
  params: ListAgentsParams = {},
): Promise<Paginated<Agent>> {
  const { data } = await apiClient.get<Paginated<Agent>>("/admin/agents", {
    params,
  });
  return data;
}

export async function getAgentById(id: string): Promise<Agent> {
  const { data } = await apiClient.get<Agent>(`/admin/agents/${id}`);
  return data;
}

export async function blockAgent(
  id: string,
  reason?: string,
): Promise<Agent> {
  const { data } = await apiClient.post<Agent>(
    `/admin/agents/${id}/block`,
    reason ? { reason } : {},
  );
  return data;
}

export async function unblockAgent(id: string): Promise<Agent> {
  const { data } = await apiClient.post<Agent>(`/admin/agents/${id}/unblock`);
  return data;
}

// Positive `delta` credits float, negative debits. `reason` is required so the
// adjustment shows up usefully in the audit log.
export async function adjustAgentFloat(input: {
  agentId: string;
  delta: number;
  reason: string;
}): Promise<Agent> {
  const { data } = await apiClient.post<Agent>(
    `/admin/agents/${input.agentId}/float-adjust`,
    { delta: input.delta, reason: input.reason },
  );
  return data;
}

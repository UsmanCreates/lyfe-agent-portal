import type { Invite, OtpDispatchResult, Session } from "@/types";

import { apiClient } from "./client";

// Password sign-in accepts either email or phone, plus a password. The mock
// backend matches the public contract: the body has exactly one of `email`
// or `phone`.
export type PasswordSignInInput =
  | { email: string; password: string }
  | { phone: string; password: string };

export async function signInWithPassword(
  input: PasswordSignInInput,
): Promise<Session> {
  const { data } = await apiClient.post<Session>(
    "/auth/sign-in/password",
    input,
  );
  return data;
}

export async function requestOtp(input: {
  phone: string;
}): Promise<OtpDispatchResult> {
  const { data } = await apiClient.post<OtpDispatchResult>(
    "/auth/sign-in/otp-request",
    input,
  );
  return data;
}

export async function verifyOtp(input: {
  phone: string;
  code: string;
}): Promise<Session> {
  const { data } = await apiClient.post<Session>(
    "/auth/sign-in/otp-verify",
    input,
  );
  return data;
}

export async function signOut(): Promise<void> {
  await apiClient.post("/auth/sign-out");
}

export async function signOutAll(): Promise<void> {
  await apiClient.post("/auth/sign-out-all");
}

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await apiClient.post("/auth/change-password", input);
}

// Manual refresh. The interceptor in client.ts also calls /auth/refresh
// (bypassing this function to avoid re-entering itself), but app code that
// needs to refresh proactively can call this.
export async function refreshSession(input: {
  refreshToken: string;
}): Promise<{ accessToken: string; refreshToken: string }> {
  const { data } = await apiClient.post<{
    accessToken: string;
    refreshToken: string;
  }>("/auth/refresh", input);
  return data;
}

export async function requestPasswordReset(input: {
  emailOrPhone: string;
}): Promise<OtpDispatchResult> {
  const { data } = await apiClient.post<OtpDispatchResult>(
    "/auth/forgot-password",
    input,
  );
  return data;
}

export async function confirmPasswordReset(input: {
  emailOrPhone: string;
  code: string;
  newPassword: string;
}): Promise<void> {
  await apiClient.post("/auth/reset-password", input);
}

// ---------- Invite acceptance ----------

// Looks up an invite by token. The accept-invite page calls this first to
// decide whether to show the form or an "invite invalid" message.
export async function lookupInvite(token: string): Promise<Invite> {
  const { data } = await apiClient.get<Invite>(
    `/auth/invite/${encodeURIComponent(token)}`,
  );
  return data;
}

export interface AcceptInviteInput {
  token: string;
  fullName: string;
  agencyName: string;
  // International form, e.g. "+2207000099".
  phone: string;
  countryCode: string;
  password: string;
}

export async function acceptInvite(input: AcceptInviteInput): Promise<Session> {
  const { data } = await apiClient.post<Session>("/auth/accept-invite", input);
  return data;
}

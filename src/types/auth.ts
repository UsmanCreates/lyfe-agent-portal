import type { Role, User } from "./user";

export interface Session {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface Invite {
  token: string;
  email: string;
  role: Role;
  expiresAt: string;
  used: boolean;
}

// Backend reply to an OTP request. `__debug_code` is only ever populated by
// the MSW mock so we can read the code from the network panel or our own
// console without a real SMS gateway. Underscored to make it look unmistakably
// debug-only — never read this field in production code.
export interface OtpDispatchResult {
  sent: boolean;
  __debug_code?: string;
}

// The reset-password page reads a `?token=` query parameter, decodes it, and
// uses the email/phone + OTP code inside to submit the actual password reset.
//
// In real production the backend will issue an opaque short-lived token and
// the email/phone + OTP won't be exposed in URLs. For v1 mocks we encode them
// directly in a base64 payload so the in-memory mock store can verify the OTP
// without a separate token-exchange endpoint.

interface ResetTokenPayload {
  emailOrPhone: string;
  code: string;
}

// URL-safe base64 — replace standard `+/=` with `-_~` so the token can live
// in a query string without re-encoding surprises.
function toUrlSafe(s: string): string {
  return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromUrlSafe(s: string): string {
  const restored = s.replace(/-/g, "+").replace(/_/g, "/");
  // Pad back to a multiple of 4 so atob doesn't complain.
  const pad = restored.length % 4;
  return pad ? restored + "=".repeat(4 - pad) : restored;
}

export function buildResetToken(emailOrPhone: string, code: string): string {
  const json = JSON.stringify({ emailOrPhone, code });
  if (typeof window === "undefined") {
    return toUrlSafe(Buffer.from(json, "utf-8").toString("base64"));
  }
  return toUrlSafe(window.btoa(json));
}

export function parseResetToken(token: string): ResetTokenPayload | null {
  if (!token) return null;
  try {
    const restored = fromUrlSafe(token);
    const json =
      typeof window === "undefined"
        ? Buffer.from(restored, "base64").toString("utf-8")
        : window.atob(restored);
    const parsed = JSON.parse(json) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as Record<string, unknown>).emailOrPhone === "string" &&
      typeof (parsed as Record<string, unknown>).code === "string"
    ) {
      return parsed as ResetTokenPayload;
    }
    return null;
  } catch {
    return null;
  }
}

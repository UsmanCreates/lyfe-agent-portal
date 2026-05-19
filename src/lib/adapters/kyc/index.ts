import { mockKycAdapter } from "./mock.adapter";
import { smileIdKycAdapter } from "./smileid.adapter";

import type { KycProvider } from "./types";

export type { KycProvider } from "./types";
export type {
  KycDocumentsInput,
  KycMetadata,
  KycStatusResult,
  KycSubmissionResult,
} from "./types";

// KYC_PROVIDER is a server-side env var (no NEXT_PUBLIC_ prefix). Reading it
// on the client returns `undefined` and we fall through to the smileid
// adapter's own runtime check — which itself falls back to mocks when the
// rest of the Smile ID credentials aren't configured. The net effect: day-1
// development is mocks-only, no env vars needed.
function pickProvider(): KycProvider {
  const explicit = process.env.KYC_PROVIDER;
  if (explicit === "mock") return mockKycAdapter;
  if (explicit === "smileid") return smileIdKycAdapter;
  // Default: try smileid (which itself handles the missing-config case).
  return smileIdKycAdapter;
}

export const kycProvider: KycProvider = pickProvider();

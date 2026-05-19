import { mockKycAdapter } from "./mock.adapter";

import type {
  KycDocumentsInput,
  KycMetadata,
  KycProvider,
  KycStatusResult,
  KycSubmissionResult,
} from "./types";

// Smile ID requires four pieces of server-side configuration. We can't and
// shouldn't read these from the browser bundle (NEXT_PUBLIC_ would ship the
// API key to every visitor), so the adapter inspects them in two stages:
//
//   1. Module load — see if the names look configured at all (i.e. are non-
//      empty when read from process.env on the server). Anything missing is
//      logged once and we fall back to the mock adapter. This is the lane
//      that lets day 1 of development run on mocks end-to-end without
//      touching real Smile ID.
//
//   2. Runtime — the adapter funnels calls through our own /api/kyc/smileid/*
//      route handlers (not built yet). Those handlers sign requests with the
//      partner_id + API key and hit the Smile ID REST endpoints documented at
//      https://docs.smileidentity.com. Keeping the credentials server-side is
//      how SmartSelfie + Document Verification are intended to be wired up:
//      the browser captures the files via FormData, our backend signs +
//      forwards, and Smile ID's callback hits SMILEID_CALLBACK_URL when the
//      decision lands.
//
// If the server endpoint isn't reachable (404 / network error), we surface
// the error rather than silently re-falling-back at runtime — silent
// fallback at that point would hide real configuration mistakes from
// production.

interface SmileIdConfig {
  partnerId: string;
  apiKey: string;
  callbackUrl: string;
  env: "sandbox" | "production";
}

function readConfig(): SmileIdConfig | null {
  // process.env access is safe on both server and client; on the client
  // anything not NEXT_PUBLIC_-prefixed is `undefined`, so the missing-config
  // path triggers in the browser bundle automatically.
  const partnerId = process.env.SMILEID_PARTNER_ID;
  const apiKey = process.env.SMILEID_API_KEY;
  const callbackUrl = process.env.SMILEID_CALLBACK_URL;
  const envRaw = process.env.SMILEID_ENV;
  if (!partnerId || !apiKey || !callbackUrl || !envRaw) return null;
  if (envRaw !== "sandbox" && envRaw !== "production") return null;
  return { partnerId, apiKey, callbackUrl, env: envRaw };
}

let warned = false;
function warnOnce(message: string): void {
  if (warned) return;
  warned = true;
  console.warn(`[kyc.smileid] ${message}`);
}

const config = readConfig();

// Real Smile ID adapter. Files travel over multipart to our own backend
// proxy at /api/kyc/smileid/*; the backend handles the partner-signature
// dance with Smile ID and forwards the decision back.
const realAdapter: KycProvider = {
  async submit(
    documents: KycDocumentsInput,
    metadata: KycMetadata,
  ): Promise<KycSubmissionResult> {
    const form = new FormData();
    form.append("metadata", JSON.stringify(metadata));
    form.append("primaryDocType", documents.primary.type);
    form.append("primaryFront", documents.primary.front);
    if (documents.primary.back) {
      form.append("primaryBack", documents.primary.back);
    }
    form.append("selfie", documents.selfie);
    if (documents.supporting) {
      form.append("supportingDocType", documents.supporting.type);
      form.append("supporting", documents.supporting.file);
    }
    const res = await fetch("/api/kyc/smileid/submit", {
      method: "POST",
      body: form,
      credentials: "include",
    });
    if (!res.ok) {
      throw new Error(
        `Smile ID submit failed (${res.status}). Check the /api/kyc/smileid/submit route handler.`,
      );
    }
    return (await res.json()) as KycSubmissionResult;
  },

  async getStatus(submissionId: string): Promise<KycStatusResult> {
    const res = await fetch(
      `/api/kyc/smileid/status/${encodeURIComponent(submissionId)}`,
      { credentials: "include" },
    );
    if (!res.ok) {
      throw new Error(
        `Smile ID status fetch failed (${res.status}). Check the route handler.`,
      );
    }
    return (await res.json()) as KycStatusResult;
  },
};

// Public export: real adapter if Smile ID is fully configured, otherwise the
// mock with a one-time warning so day-1 work proceeds without surprises.
export const smileIdKycAdapter: KycProvider = config
  ? realAdapter
  : (() => {
      warnOnce(
        "Smile ID env vars not set (SMILEID_PARTNER_ID, SMILEID_API_KEY, SMILEID_CALLBACK_URL, SMILEID_ENV). Falling back to mock adapter.",
      );
      return mockKycAdapter;
    })();

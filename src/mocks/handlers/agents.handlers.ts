import { http, HttpResponse } from "msw";

import { updateAgent } from "../db";
import { forbidden, getActor, unauthorized } from "./_auth";
import { chaos } from "./_chaos";
import { API_BASE } from "./_constants";

async function safeJson(request: Request): Promise<Record<string, unknown>> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// /agents/me KYC endpoints used to live here; they moved to kyc.handlers.ts
// under the /kyc/* namespace once the dedicated KYC adapter landed.
export const agentsHandlers = [
  http.get(`${API_BASE}/agents/me`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "agent") return forbidden();
    return HttpResponse.json(ctx.actor);
  }),

  http.patch(`${API_BASE}/agents/me`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "agent") return forbidden();
    const body = await safeJson(request);
    const patch: Record<string, unknown> = {};
    for (const key of [
      "fullName",
      "agencyName",
      "agencyAddress",
      "phone",
      "email",
    ] as const) {
      if (typeof body[key] === "string") patch[key] = body[key];
    }
    const updated = updateAgent(ctx.actor.id, patch);
    return HttpResponse.json(updated);
  }),
];

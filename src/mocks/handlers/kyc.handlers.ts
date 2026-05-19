import { http, HttpResponse } from "msw";

import {
  appendAuditLog,
  findKycByAgentId,
  findKycById,
  kycSubmissions,
  mockUploadUrl,
  setKycStatusBySubmissionId,
  upsertKycSubmission,
} from "../db";
import { forbidden, getActor, unauthorized } from "./_auth";
import { chaos } from "./_chaos";
import { API_BASE } from "./_constants";

import type {
  BusinessType,
  KycSubmission,
  PrimaryDocType,
  SupportingDocType,
} from "@/types";

async function safeJson(request: Request): Promise<Record<string, unknown>> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// ---------- Helpers for parsing the multipart submit payload ----------
//
// The wizard sends fields as scattered FormData entries (no nested JSON). We
// pull each scalar out by name, and for files we mint a `mock://uploads/<uuid>`
// URL — MSW obviously can't write the bytes anywhere.

function strField(form: FormData, name: string): string | undefined {
  const v = form.get(name);
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function fileFieldUrl(form: FormData, name: string): string | undefined {
  const v = form.get(name);
  if (v == null) return undefined;
  if (typeof v === "string") return v || undefined;
  return mockUploadUrl();
}

const PRIMARY_DOC_TYPES: ReadonlyArray<PrimaryDocType> = [
  "national_id",
  "drivers_license",
  "passport",
];
const SUPPORTING_DOC_TYPES: ReadonlyArray<SupportingDocType> = [
  "utility_bill",
  "tin_certificate",
  "business_license",
  "other",
];
const BUSINESS_TYPES: ReadonlyArray<BusinessType> = [
  "physical",
  "online",
  "both",
];

const isPrimaryDocType = (v: string): v is PrimaryDocType =>
  (PRIMARY_DOC_TYPES as ReadonlyArray<string>).includes(v);
const isSupportingDocType = (v: string): v is SupportingDocType =>
  (SUPPORTING_DOC_TYPES as ReadonlyArray<string>).includes(v);
const isBusinessType = (v: string): v is BusinessType =>
  (BUSINESS_TYPES as ReadonlyArray<string>).includes(v);

function invalid(message: string): Response {
  return HttpResponse.json(
    { error: { code: "INVALID_INPUT", message } },
    { status: 400 },
  );
}

export const kycHandlers = [
  // Agent: the current agent's submission, if any.
  http.get(`${API_BASE}/kyc/me`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "agent") return forbidden();
    const kyc = findKycByAgentId(ctx.actor.id);
    if (!kyc) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(kyc);
  }),

  // Agent: create/replace the current agent's submission. Multipart only —
  // matches the kyc adapter contract. Documents are stored as fake URLs;
  // metadata fields ride alongside in the same FormData.
  http.post(`${API_BASE}/kyc/submit`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "agent") return forbidden();

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return invalid("Submit must be multipart/form-data.");
    }
    const form = await request.formData();

    const fullName = strField(form, "fullName");
    const dateOfBirth = strField(form, "dateOfBirth");
    const gender = strField(form, "gender");
    const nationality = strField(form, "nationality");
    const residentialAddress = strField(form, "residentialAddress");
    const agencyName = strField(form, "agencyName");
    const agencyAddress = strField(form, "agencyAddress");
    const businessType = strField(form, "businessType");
    const tin = strField(form, "tin");
    const primaryType = strField(form, "primaryDocType");

    const frontUrl = fileFieldUrl(form, "primaryFront");
    const backUrl = fileFieldUrl(form, "primaryBack");
    const selfieUrl = fileFieldUrl(form, "selfie");
    const supportingType = strField(form, "supportingDocType");
    const supportingUrl = fileFieldUrl(form, "supporting");

    if (
      !fullName ||
      !dateOfBirth ||
      !gender ||
      !nationality ||
      !residentialAddress
    ) {
      return invalid("All personal-details fields are required.");
    }
    if (!agencyName || !agencyAddress || !businessType) {
      return invalid("agencyName, agencyAddress, and businessType are required.");
    }
    if (!isBusinessType(businessType)) {
      return invalid(`businessType must be one of ${BUSINESS_TYPES.join(", ")}.`);
    }
    if (!primaryType || !isPrimaryDocType(primaryType)) {
      return invalid("primaryDocType is required and must be valid.");
    }
    if (!frontUrl) return invalid("primaryFront is required.");
    if (
      (primaryType === "national_id" || primaryType === "drivers_license") &&
      !backUrl
    ) {
      return invalid("primaryBack is required for national ID and driver's license.");
    }
    if (!selfieUrl) return invalid("selfie is required.");
    if (supportingType && !isSupportingDocType(supportingType)) {
      return invalid(
        `supportingDocType must be one of ${SUPPORTING_DOC_TYPES.join(", ")}.`,
      );
    }
    if (supportingUrl && !supportingType) {
      return invalid("supportingDocType is required when supporting file is attached.");
    }

    const submission: Omit<KycSubmission, "id" | "agentId" | "submittedAt"> = {
      personal: {
        fullName,
        dateOfBirth,
        gender: gender as KycSubmission["personal"]["gender"],
        nationality,
        residentialAddress,
      },
      agency: {
        agencyName,
        agencyAddress,
        businessType: businessType as BusinessType,
        tin: tin || undefined,
      },
      documents: {
        primary: {
          type: primaryType as PrimaryDocType,
          frontUrl,
          backUrl: primaryType === "passport" ? undefined : backUrl,
        },
        selfieUrl,
        supporting:
          supportingType && supportingUrl
            ? {
                type: supportingType as SupportingDocType,
                url: supportingUrl,
              }
            : undefined,
      },
      status: "pending",
    };
    const saved = upsertKycSubmission(ctx.actor.id, submission);
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "agent",
      action: "agent_kyc_submitted",
      targetType: "kyc",
      targetId: saved.id,
    });
    return HttpResponse.json(
      { submissionId: saved.id, status: saved.status },
      { status: 201 },
    );
  }),

  // Admin: review queue. Optional ?status filter; defaults to "pending" since
  // that's the most common admin view.
  http.get(`${API_BASE}/admin/kyc-queue`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const url = new URL(request.url);
    const status = url.searchParams.get("status") ?? "pending";
    const items =
      status === "all"
        ? kycSubmissions
        : kycSubmissions.filter((k) => k.status === status);
    return HttpResponse.json({ items, total: items.length });
  }),

  // Admin: approve a specific submission by its `kyc-xxx` id.
  http.post(`${API_BASE}/admin/kyc/:id/approve`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const id = String(params.id);
    if (!findKycById(id)) return new HttpResponse(null, { status: 404 });
    const updated = setKycStatusBySubmissionId(id, "approved", ctx.actor.id);
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_kyc_approved",
      targetType: "kyc",
      targetId: id,
    });
    return HttpResponse.json(updated);
  }),

  http.post(`${API_BASE}/admin/kyc/:id/reject`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const body = await safeJson(request);
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!reason) return invalid("reason is required.");
    const id = String(params.id);
    if (!findKycById(id)) return new HttpResponse(null, { status: 404 });
    const updated = setKycStatusBySubmissionId(
      id,
      "rejected",
      ctx.actor.id,
      reason,
    );
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_kyc_rejected",
      targetType: "kyc",
      targetId: id,
      metadata: { reason },
    });
    return HttpResponse.json(updated);
  }),
];

import type {
  KycPersonal,
  KycAgency,
  KycStatus,
  KycSubmission,
  Paginated,
  PrimaryDocType,
  SupportingDocType,
} from "@/types";

import { apiClient } from "./client";

// ---------- Agent endpoints ----------

export interface SubmitKycInput {
  personal: KycPersonal;
  agency: KycAgency;
  primary: {
    type: PrimaryDocType;
    front: File;
    // Two-sided docs (national_id, drivers_license) include a back.
    back?: File;
  };
  selfie: File;
  supporting?: {
    type: SupportingDocType;
    file: File;
  };
}

export interface SubmitKycResult {
  submissionId: string;
  status: KycStatus;
}

// Posts the wizard payload as multipart/form-data. We don't set a Content-Type
// header explicitly — letting axios add the boundary is essential.
export async function submitKyc(input: SubmitKycInput): Promise<SubmitKycResult> {
  const form = new FormData();
  form.append("fullName", input.personal.fullName);
  form.append("dateOfBirth", input.personal.dateOfBirth);
  form.append("gender", input.personal.gender);
  form.append("nationality", input.personal.nationality);
  form.append("residentialAddress", input.personal.residentialAddress);
  form.append("agencyName", input.agency.agencyName);
  form.append("agencyAddress", input.agency.agencyAddress);
  form.append("businessType", input.agency.businessType);
  if (input.agency.tin) form.append("tin", input.agency.tin);
  form.append("primaryDocType", input.primary.type);
  form.append("primaryFront", input.primary.front);
  if (input.primary.back) form.append("primaryBack", input.primary.back);
  form.append("selfie", input.selfie);
  if (input.supporting) {
    form.append("supportingDocType", input.supporting.type);
    form.append("supporting", input.supporting.file);
  }
  const { data } = await apiClient.post<SubmitKycResult>("/kyc/submit", form);
  return data;
}

export async function getMyKycStatus(): Promise<KycSubmission | null> {
  try {
    const { data } = await apiClient.get<KycSubmission>("/kyc/me");
    return data;
  } catch (err) {
    // 404 means "no submission yet" — surface that as null so callers can
    // branch on it without pattern-matching on errors.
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

// ---------- Admin endpoints ----------

export async function listKycQueue(
  params: { status?: KycStatus | "all" } = {},
): Promise<Paginated<KycSubmission>> {
  const { data } = await apiClient.get<Paginated<KycSubmission>>(
    "/admin/kyc-queue",
    { params },
  );
  return data;
}

export async function approveKyc(submissionId: string): Promise<KycSubmission> {
  const { data } = await apiClient.post<KycSubmission>(
    `/admin/kyc/${encodeURIComponent(submissionId)}/approve`,
  );
  return data;
}

export async function rejectKyc(
  submissionId: string,
  reason: string,
): Promise<KycSubmission> {
  const { data } = await apiClient.post<KycSubmission>(
    `/admin/kyc/${encodeURIComponent(submissionId)}/reject`,
    { reason },
  );
  return data;
}

// Legacy alias retained so older code (or future admin pages still being
// drafted) keeps compiling. New code should call listKycQueue directly.
export const listPendingKyc = (): Promise<Paginated<KycSubmission>> =>
  listKycQueue({ status: "pending" });

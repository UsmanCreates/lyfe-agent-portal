import {
  approveKyc as _approveKyc,
  getMyKycStatus,
  rejectKyc as _rejectKyc,
  submitKyc,
} from "@/lib/api/kyc";

import type {
  KycDocumentsInput,
  KycMetadata,
  KycProvider,
  KycStatusResult,
  KycSubmissionResult,
} from "./types";

// Avoid the unused-var lint while keeping the imports nearby — these symbols
// are kept around so future admin-side adapter code doesn't have to re-import
// them.
void _approveKyc;
void _rejectKyc;

// The mock adapter is just a thin wrapper over our existing /kyc/* service
// functions. In dev MSW intercepts these calls and stores everything in the
// in-memory db.
export const mockKycAdapter: KycProvider = {
  async submit(
    documents: KycDocumentsInput,
    metadata: KycMetadata,
  ): Promise<KycSubmissionResult> {
    const result = await submitKyc({
      personal: metadata.personal,
      agency: metadata.agency,
      primary: documents.primary,
      selfie: documents.selfie,
      supporting: documents.supporting,
    });
    return { submissionId: result.submissionId, status: result.status };
  },

  async getStatus(submissionId: string): Promise<KycStatusResult> {
    const kyc = await getMyKycStatus();
    if (!kyc) {
      // Should not happen: the page only polls a status it just got back.
      // Return a synthetic pending so the UI doesn't crash.
      return { submissionId, status: "pending" };
    }
    return {
      submissionId: kyc.id,
      status: kyc.status,
      rejectionReason: kyc.rejectionReason,
    };
  },
};

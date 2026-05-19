import type {
  KycAgency,
  KycPersonal,
  KycStatus,
  PrimaryDocType,
  SupportingDocType,
} from "@/types";

// The wizard hands the adapter a structured payload (files + metadata).
// Different adapters can decide whether to ship that straight to our backend
// or hand it to a third-party provider's SDK.
export interface KycDocumentsInput {
  primary: {
    type: PrimaryDocType;
    front: File;
    back?: File;
  };
  selfie: File;
  supporting?: {
    type: SupportingDocType;
    file: File;
  };
}

export interface KycMetadata {
  personal: KycPersonal;
  agency: KycAgency;
}

export interface KycSubmissionResult {
  submissionId: string;
  status: KycStatus;
}

export interface KycStatusResult {
  submissionId: string;
  status: KycStatus;
  rejectionReason?: string;
}

export interface KycProvider {
  // Submit the wizard payload. Returns the submission id (used to poll
  // status later) and the initial status, which for both adapters is
  // "pending" until a reviewer acts.
  submit(
    documents: KycDocumentsInput,
    metadata: KycMetadata,
  ): Promise<KycSubmissionResult>;

  // Poll the current status of a previously-submitted submission. Used by
  // the /kyc/pending page to detect approve/reject decisions.
  getStatus(submissionId: string): Promise<KycStatusResult>;
}

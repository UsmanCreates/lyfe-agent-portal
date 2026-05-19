export type KycStatus = "pending" | "approved" | "rejected";

// Primary identity document. National ID and driver's license have two sides;
// passports have a single page that contains all required info.
export type PrimaryDocType = "national_id" | "drivers_license" | "passport";

// Things an agent might attach beyond their primary ID. Free-text "other" lets
// the agent submit anything else compliance asks for.
export type SupportingDocType =
  | "utility_bill"
  | "tin_certificate"
  | "business_license"
  | "other";

export type BusinessType = "physical" | "online" | "both";

export interface KycPersonal {
  fullName: string;
  // YYYY-MM-DD. Stored as a string so it round-trips through JSON cleanly.
  dateOfBirth: string;
  gender: "male" | "female" | "other" | "prefer_not_to_say";
  nationality: string;
  residentialAddress: string;
}

export interface KycAgency {
  agencyName: string;
  agencyAddress: string;
  businessType: BusinessType;
  // Tax Identification Number. Optional — not every agency has one.
  tin?: string;
}

export interface KycDocuments {
  primary: {
    type: PrimaryDocType;
    frontUrl: string;
    // Only present for two-sided documents (national_id, drivers_license).
    backUrl?: string;
  };
  selfieUrl: string;
  supporting?: {
    type: SupportingDocType;
    url: string;
  };
}

export interface KycSubmission {
  id: string;
  agentId: string;
  personal: KycPersonal;
  agency: KycAgency;
  documents: KycDocuments;
  status: KycStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  submittedAt: string;
}

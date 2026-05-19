import type { Currency } from "./money";

export type TransactionStatus = "success" | "failed" | "pending";
export type TransactionType = "cash_deposit" | "pull" | "push";

export interface Transaction {
  id: string;
  agentId: string;
  customerPhone: string;
  countryCode: string;
  // Amount in minor units of `currency`. For GMD that means bututs (×100).
  amount: number;
  currency: Currency;
  type: TransactionType;
  status: TransactionStatus;
  // Format: LYF-YYYYMMDD-XXXXXX
  referenceNumber: string;
  createdAt: string;
  failureReason?: string;
}

// Server-side joined shape returned by the admin transactions endpoint.
export interface AdminTransaction extends Transaction {
  agentName: string | null;
}

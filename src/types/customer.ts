// Lightweight customer payload — what the agent portal sees about a customer
// when starting a deposit. Real customer records (KYC, balance, history) live
// on the wallet side; the agent only ever needs enough to confirm "this is
// the right person".
export type WalletStatus = "active" | "frozen";

export interface CustomerLookup {
  // International form, e.g. "+2207712345".
  phone: string;
  // Display-only, partially masked: "F***** J*****".
  masked: string;
  // Display-only, partially masked: "+220 77** *45".
  maskedPhone: string;
  walletStatus: WalletStatus;
}

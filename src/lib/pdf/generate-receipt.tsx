import { pdf } from "@react-pdf/renderer";

import type {
  Agent,
  Currency,
  CustomerLookup,
  Transaction,
} from "@/types";

import { ReceiptDocument } from "./receipt";

interface ReceiptInput {
  transaction: Transaction;
  agent: Agent;
  customer: CustomerLookup;
  rates: Partial<Record<Currency, number>>;
}

// Builds the PDF and hands back a Blob. Useful when the caller wants to
// preview, upload, or attach the receipt rather than immediately download.
export async function generateReceipt(input: ReceiptInput): Promise<Blob> {
  const doc = (
    <ReceiptDocument
      transaction={input.transaction}
      agent={input.agent}
      customer={input.customer}
      rates={input.rates}
    />
  );
  return await pdf(doc).toBlob();
}

// Generates the receipt and triggers a browser download. The temporary
// anchor element + revokeObjectURL pattern is the standard way to do this
// from JS — there's no File System Access fallback here on purpose; if the
// browser blocks the download the user can still see the error via the
// caller's catch.
export async function downloadReceipt(input: ReceiptInput): Promise<void> {
  const blob = await generateReceipt(input);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lyfe-receipt-${input.transaction.referenceNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

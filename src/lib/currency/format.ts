import type { Currency } from "@/types";

// All money in this codebase is stored in minor units (1 GMD = 100 bututs).
// Centralising formatting here keeps display logic out of components.

const FALLBACK_LOCALE = "en-GB";

// `Intl.NumberFormat` with `style: "currency"` and `currency: "GMD"` produces
// different output across browsers (some render the ISO code, some render
// a symbol). For consistency we format the amount as a plain number and
// prepend the code ourselves.
function formatNumber(amountMajor: number): string {
  return new Intl.NumberFormat(FALLBACK_LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMajor);
}

// formatGmd(123456) === "GMD 1,234.56"
export function formatGmd(amountMinor: number): string {
  return `GMD ${formatNumber(amountMinor / 100)}`;
}

// formatIndicative(123456, { USD: 0.014, GBP: 0.011, EUR: 0.013 })
//   === "≈ USD 17.28 · GBP 13.58 · EUR 16.05"
//
// `rates` is what the forex API returns: an object keyed by currency code,
// each value the multiplier to convert 1 GMD to that currency. Codes that
// are missing from the rates object are skipped silently — the dashboard
// shouldn't show "GBP ?" if the backend dropped a quote.
export function formatIndicative(
  gmdMinor: number,
  rates: Partial<Record<Currency, number>>,
): string {
  const major = gmdMinor / 100;
  const targets: ReadonlyArray<Exclude<Currency, "GMD">> = ["USD", "GBP", "EUR"];
  const parts: string[] = [];
  for (const code of targets) {
    const rate = rates[code];
    if (rate == null) continue;
    parts.push(`${code} ${(major * rate).toFixed(2)}`);
  }
  if (parts.length === 0) return "";
  return `≈ ${parts.join(" · ")}`;
}

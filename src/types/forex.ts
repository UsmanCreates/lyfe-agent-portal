import type { Currency } from "./money";

export interface ForexRates {
  base: Currency;
  // Partial because the backend may not quote every currency we know about.
  rates: Partial<Record<Currency, number>>;
  fetchedAt: string;
}

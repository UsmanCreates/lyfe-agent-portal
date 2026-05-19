export type Currency = "GMD" | "USD" | "GBP" | "EUR";

// All money in this codebase is represented in minor units. Floats are not
// safe for currency math, so we store 1 GMD as 100 bututs. Format with
// `formatMoney` from src/lib/utils.ts when displaying.
export interface Money {
  amount: number;
  currency: Currency;
}

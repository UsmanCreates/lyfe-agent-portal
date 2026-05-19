import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import type { Money } from "@/types";

// `cn` merges Tailwind class names safely, deduping conflicting utilities.
// Used by every shadcn/ui component for variant + className composition.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Every currency we deal with happens to use two-decimal minor units.
const MINOR_UNITS_PER_MAJOR = 100;

// Formats a Money for display. Uses Intl.NumberFormat so locale conventions
// (separators, currency placement, RTL) are correct.
//
//   formatMoney({ amount: 12345, currency: "GMD" })
//     // → "GMD 123.45"  (in en-GB)
export function formatMoney(money: Money, locale: string = "en-GB"): string {
  const major = money.amount / MINOR_UNITS_PER_MAJOR;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: money.currency,
  }).format(major);
}

// Parses a user-typed GMD amount (e.g. "1,234.56") to minor units (123456).
// Returns null when the input is empty or syntactically invalid; callers
// should surface that to the form field as a validation error rather than
// substituting a default.
export function parseGmdInput(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, "");
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const asFloat = Number(cleaned);
  if (!Number.isFinite(asFloat) || asFloat < 0) return null;
  // Round once at the end to avoid binary float drift (e.g. 0.1 + 0.2).
  return Math.round(asFloat * MINOR_UNITS_PER_MAJOR);
}

// Converts an amount in minor units from one currency to another given the
// rates of both against a common base. Returns minor units, rounded.
//
//   GMD→USD with rates { GMD: 1, USD: 0.014 }:
//     convertMoney(1_000_00, 1, 0.014) // 14000 GMD bututs of value × USD/GMD
//
// Throws if `fromRate` is zero — that would be a configuration bug, not a
// runtime user error.
export function convertMoney(
  amount: number,
  fromRate: number,
  toRate: number,
): number {
  if (fromRate === 0) {
    throw new Error("convertMoney: fromRate must be non-zero");
  }
  return Math.round(amount * (toRate / fromRate));
}

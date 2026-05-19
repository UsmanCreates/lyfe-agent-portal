import { GAMBIA } from "./gambia";

import type { CountryConfig } from "./gambia";

// Registry of every country the portal can be launched for. Adding a new
// country = create another file alongside gambia.ts that exports a
// CountryConfig and register it here.
const COUNTRIES = {
  gambia: GAMBIA,
} as const;

type CountryKey = keyof typeof COUNTRIES;

function pickCountry(): CountryConfig {
  const key = (process.env.NEXT_PUBLIC_COUNTRY ?? "gambia").toLowerCase();
  if (key in COUNTRIES) {
    return COUNTRIES[key as CountryKey];
  }
  if (typeof console !== "undefined") {
    console.warn(
      `[country] NEXT_PUBLIC_COUNTRY="${key}" is not registered; falling back to Gambia.`,
    );
  }
  return COUNTRIES.gambia;
}

// Active country for this deployment. Import this throughout the app —
// never hard-code currency, phone prefix, transaction limits, etc.
export const COUNTRY: CountryConfig = pickCountry();

export type { CountryConfig } from "./gambia";

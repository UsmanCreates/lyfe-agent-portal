import type { Currency, PrimaryDocType, SupportingDocType } from "@/types";

// ---------- Country configuration ----------
//
// Everything country-specific about The Gambia lives here. The app should
// never hard-code phone prefixes, currency codes, transaction limits, etc.
// — it should import `COUNTRY` from "@/lib/countries" and pull values off
// that. Adding another country is then a matter of duplicating this file
// and pointing src/lib/countries/index.ts at the new key.

export interface KycDocumentOption<T extends string> {
  value: T;
  label: string;
}

export interface CountryConfig {
  iso: string;
  name: string;

  // Currency
  currency: Currency;
  currencySymbol: string;

  // Phone
  phoneCountryCode: string;
  phoneLocalDigits: number;
  phoneFormatter: (local: string) => string;

  // Time
  timezone: string;

  // KYC
  kycDocumentOptions: {
    primary: ReadonlyArray<KycDocumentOption<PrimaryDocType>>;
    supporting: ReadonlyArray<KycDocumentOption<SupportingDocType>>;
  };

  // Transactions (minor units — bututs / cents).
  transactionLimits: {
    min: number;
    max: number;
  };

  // Adapter selection — the layer that talks to the country-specific
  // payment rail and KYC provider. Used at runtime by the adapter index
  // files to pick the right implementation.
  paymentAdapter: "gamswitch";
  kycAdapter: "smileid";

  // Legacy alias retained so existing references to `deposit.{min,max}Minor`
  // keep compiling. New code should use `transactionLimits`.
  deposit: {
    minMinor: number;
    maxMinor: number;
  };
  nationalPhoneLength: number;
  countryCode: string;
}

// Format the 7-digit Gambian local number as "+220 7712345". Real Gambian
// numbering plan often splits it further (e.g. "+220 771 2345"), but the
// dashboard reads more cleanly with a single block. Adjust here if the
// product wants a different visual grouping.
function formatGambianPhone(local: string): string {
  return `+220 ${local}`;
}

export const GAMBIA: CountryConfig = {
  iso: "GM",
  name: "The Gambia",

  currency: "GMD",
  // Officially the currency symbol is "D" (Dalasi); we render "GMD" in the
  // app because three-letter codes are universally understood. The symbol
  // is here for any future need.
  currencySymbol: "D",

  phoneCountryCode: "+220",
  phoneLocalDigits: 7,
  phoneFormatter: formatGambianPhone,

  // Gambia sits on GMT year-round (no DST). The receipt PDF uses this when
  // labelling timestamps.
  timezone: "GMT",

  kycDocumentOptions: {
    primary: [
      { value: "national_id", label: "National ID" },
      { value: "drivers_license", label: "Driver's License" },
      { value: "passport", label: "Passport" },
    ],
    supporting: [
      { value: "utility_bill", label: "Utility Bill" },
      { value: "tin_certificate", label: "TIN Certificate" },
      { value: "business_license", label: "Business License" },
      { value: "other", label: "Other" },
    ],
  },

  transactionLimits: {
    min: 50_00, // 50 GMD
    max: 50_000_00, // 50,000 GMD
  },

  paymentAdapter: "gamswitch",
  kycAdapter: "smileid",

  // ---- Legacy field aliases ----
  deposit: {
    minMinor: 50_00,
    maxMinor: 50_000_00,
  },
  nationalPhoneLength: 7,
  countryCode: "+220",
};

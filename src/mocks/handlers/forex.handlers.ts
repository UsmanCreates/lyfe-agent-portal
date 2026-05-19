import { bypass, http, HttpResponse } from "msw";

import { chaos } from "./_chaos";
import { API_BASE } from "./_constants";

// Mocked rates for offline / mocked-mode dev. ±1% jitter per refresh makes
// the dashboard feel alive without depending on an external network.
const BASE_RATES = {
  USD: 0.014,
  GBP: 0.011,
  EUR: 0.013,
} as const;

function jitter(base: number): number {
  const noise = (Math.random() * 2 - 1) * 0.01;
  return Number((base * (1 + noise)).toFixed(6));
}

function mockedRatesPayload() {
  return {
    base: "GMD" as const,
    rates: {
      USD: jitter(BASE_RATES.USD),
      GBP: jitter(BASE_RATES.GBP),
      EUR: jitter(BASE_RATES.EUR),
    },
    fetchedAt: new Date().toISOString(),
  };
}

// Upstream we proxy to when NEXT_PUBLIC_LIVE_FOREX is "true". Documented at
// https://api.exchangerate.host — historically free, may require a key now.
// We always wrap the upstream URL with msw `bypass()` so MSW doesn't try
// to intercept the request we're using to escape its own interception.
const LIVE_URL =
  "https://api.exchangerate.host/latest?base=GMD&symbols=USD,GBP,EUR";

async function fetchLiveRates(): Promise<{
  base: "GMD";
  rates: { USD?: number; GBP?: number; EUR?: number };
  fetchedAt: string;
} | null> {
  try {
    const upstream = await fetch(bypass(LIVE_URL));
    if (!upstream.ok) {
      console.warn(
        `[forex] upstream returned ${upstream.status}; using mocked rates`,
      );
      return null;
    }
    const data = (await upstream.json()) as {
      base?: string;
      rates?: { USD?: number; GBP?: number; EUR?: number };
      date?: string;
    };
    if (!data.rates) return null;
    return {
      base: "GMD",
      rates: {
        USD: data.rates.USD,
        GBP: data.rates.GBP,
        EUR: data.rates.EUR,
      },
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn("[forex] live fetch failed; using mocked rates", err);
    return null;
  }
}

const LIVE = process.env.NEXT_PUBLIC_LIVE_FOREX === "true";

export const forexHandlers = [
  http.get(`${API_BASE}/forex/rates`, async () => {
    const fail = await chaos();
    if (fail) return fail;

    if (LIVE) {
      const live = await fetchLiveRates();
      if (live) return HttpResponse.json(live);
    }
    return HttpResponse.json(mockedRatesPayload());
  }),
];

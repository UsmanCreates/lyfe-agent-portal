import { http, HttpResponse } from "msw";

import { maskInternationalPhone } from "@/lib/phone";

import { getActor, unauthorized } from "./_auth";
import { chaos } from "./_chaos";
import { API_BASE } from "./_constants";

// Test hook: this single phone number always returns walletStatus="frozen" so
// QA can exercise the "this customer's wallet is frozen" error path.
const FROZEN_WALLET_PHONE = "+2207777777";

// We don't model customers in the mock DB — they're a separate domain owned
// by the wallet side. The lookup endpoint generates a deterministic
// synthetic name from the phone number so the same number always returns
// the same masked display, which makes manual testing reproducible.
const FIRST_NAMES = [
  "Fatou",
  "Modou",
  "Isatou",
  "Lamin",
  "Aminata",
  "Ousman",
  "Awa",
  "Bakary",
];
const LAST_NAMES = [
  "Ceesay",
  "Jallow",
  "Touray",
  "Sanyang",
  "Bah",
  "Diallo",
  "Sanneh",
  "Manneh",
];

function seedFor(phone: string): number {
  let seed = 0;
  for (const ch of phone) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return seed;
}

function syntheticName(phone: string): { first: string; last: string } {
  const seed = seedFor(phone);
  return {
    first: FIRST_NAMES[seed % FIRST_NAMES.length]!,
    last: LAST_NAMES[Math.floor(seed / FIRST_NAMES.length) % LAST_NAMES.length]!,
  };
}

function maskName(name: string): string {
  if (name.length === 0) return "";
  return `${name[0]}${"*".repeat(Math.max(name.length - 1, 0))}`;
}

function invalid(message: string): Response {
  return HttpResponse.json(
    { error: { code: "INVALID_INPUT", message } },
    { status: 400 },
  );
}

export const customersHandlers = [
  // GET /customers/lookup?phone=+220xxxxxxx
  //
  // Agent-only. Returns enough to show the customer card in the deposit
  // wizard. Doesn't reveal anything an over-the-shoulder bystander could
  // use to impersonate the customer.
  http.get(`${API_BASE}/customers/lookup`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();

    const url = new URL(request.url);
    const phone = url.searchParams.get("phone")?.trim();
    if (!phone || !phone.startsWith("+")) {
      return invalid("phone is required (international form, e.g. +2207712345)");
    }

    const { first, last } = syntheticName(phone);
    return HttpResponse.json({
      phone,
      masked: `${maskName(first)} ${maskName(last)}`,
      maskedPhone: maskInternationalPhone(phone),
      walletStatus: phone === FROZEN_WALLET_PHONE ? "frozen" : "active",
    });
  }),
];

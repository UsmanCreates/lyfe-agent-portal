import { http, HttpResponse, delay } from "msw";

import {
  appendAuditLog,
  createTransaction,
  findAgentById,
  findTransactionById,
  transactions,
  updateAgent,
} from "../db";
import { COUNTRY } from "@/lib/countries";

// Test hook mirroring the customers handler — deposits to this phone fail
// the wallet-frozen check so we can exercise that error path end-to-end.
const FROZEN_WALLET_PHONE = "+2207777777";

// 800 ms baseline so the submit step has time to render the "Processing…"
// screen. Chaos still adds its own 200–600 ms on top.
const DEPOSIT_LATENCY_MS = 800;
import { forbidden, getActor, unauthorized } from "./_auth";
import { chaos } from "./_chaos";
import { API_BASE } from "./_constants";

async function safeJson(request: Request): Promise<Record<string, unknown>> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// Shared filter / sort / paginate for both the agent and admin list
// endpoints. Mirrors the wire contract documented in src/lib/api/transactions.ts.
import type { Transaction, TransactionStatus } from "@/types";

type SortKey = "createdAt" | "amount";
type SortDir = "asc" | "desc";

function filterSortPaginate<T extends Transaction>(
  items: ReadonlyArray<T>,
  url: URL,
  defaults: { pageSize: number },
): { items: T[]; total: number } {
  const fromIso = url.searchParams.get("from") ?? undefined;
  const toIso = url.searchParams.get("to") ?? undefined;
  const statusRaw = url.searchParams.get("status") ?? "";
  const statuses = statusRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean) as TransactionStatus[];
  const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
  const sortBy = ((url.searchParams.get("sortBy") ?? "createdAt") as SortKey);
  const sortDir = ((url.searchParams.get("sortDir") ?? "desc") as SortDir);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
  const pageSize = Math.max(
    1,
    Number(url.searchParams.get("pageSize") ?? String(defaults.pageSize)),
  );

  let filtered = [...items];

  if (fromIso) {
    const fromTs = new Date(fromIso).getTime();
    if (Number.isFinite(fromTs)) {
      filtered = filtered.filter(
        (t) => new Date(t.createdAt).getTime() >= fromTs,
      );
    }
  }
  if (toIso) {
    const toTs = new Date(toIso).getTime();
    if (Number.isFinite(toTs)) {
      filtered = filtered.filter(
        (t) => new Date(t.createdAt).getTime() <= toTs,
      );
    }
  }
  if (statuses.length) {
    filtered = filtered.filter((t) => statuses.includes(t.status));
  }
  if (search) {
    filtered = filtered.filter((t) => {
      // Match reference number, raw phone, or international phone — covers
      // "search by ref" and "search by last-4 of phone" naturally.
      return (
        t.referenceNumber.toLowerCase().includes(search) ||
        t.customerPhone.includes(search) ||
        (t.countryCode + t.customerPhone).includes(search)
      );
    });
  }

  filtered.sort((a, b) => {
    let cmp = 0;
    if (sortBy === "amount") cmp = a.amount - b.amount;
    else cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return sortDir === "asc" ? cmp : -cmp;
  });

  const offset = (page - 1) * pageSize;
  return {
    items: filtered.slice(offset, offset + pageSize),
    total: filtered.length,
  };
}

export const transactionsHandlers = [
  // Agent-facing list: only the caller's own transactions. Supports the
  // full filter / sort / paginate query contract — see
  // src/lib/api/transactions.ts for the public schema.
  http.get(`${API_BASE}/transactions`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "agent") return forbidden();
    const mine = transactions.filter((t) => t.agentId === ctx.actor.id);
    const url = new URL(request.url);
    return HttpResponse.json(
      filterSortPaginate(mine, url, { pageSize: 25 }),
    );
  }),

  http.get(`${API_BASE}/transactions/:id`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    const id = String(params.id);
    const tx = findTransactionById(id);
    if (!tx) return new HttpResponse(null, { status: 404 });
    // Agents can only see their own transactions; admins see everything.
    if (ctx.kind === "agent" && tx.agentId !== ctx.actor.id) return forbidden();
    return HttpResponse.json(tx);
  }),

  // The new path the deposit wizard hits. `amountMinor` instead of `amount`
  // (consistent with the rest of the API where minor units are always
  // explicit), and an extra 800 ms delay so the "Processing…" screen has
  // time to be visible.
  http.post(`${API_BASE}/transactions/deposits`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    await delay(DEPOSIT_LATENCY_MS);

    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "agent") return forbidden();
    if (ctx.actor.kycStatus !== "approved") {
      return HttpResponse.json(
        {
          error: {
            code: "KYC_NOT_APPROVED",
            message: "Your KYC must be approved before you can transact.",
          },
        },
        { status: 403 },
      );
    }

    const body = await safeJson(request);
    const customerPhone = String(body.customerPhone ?? "").trim();
    const amountMinor = Number(body.amountMinor);
    const type =
      (body.type as "cash_deposit" | "pull" | "push" | undefined) ??
      "cash_deposit";

    if (
      !customerPhone ||
      !Number.isFinite(amountMinor) ||
      !Number.isInteger(amountMinor) ||
      amountMinor <= 0
    ) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message:
              "customerPhone and a positive integer `amountMinor` are required.",
          },
        },
        { status: 400 },
      );
    }

    if (amountMinor < COUNTRY.transactionLimits.min) {
      return HttpResponse.json(
        {
          error: {
            code: "AMOUNT_BELOW_MIN",
            message: `Minimum deposit is ${(COUNTRY.transactionLimits.min / 100).toFixed(2)} GMD.`,
          },
        },
        { status: 422 },
      );
    }
    if (amountMinor > COUNTRY.transactionLimits.max) {
      return HttpResponse.json(
        {
          error: {
            code: "AMOUNT_ABOVE_MAX",
            message: `Maximum deposit is ${(COUNTRY.transactionLimits.max / 100).toFixed(2)} GMD per transaction.`,
          },
        },
        { status: 422 },
      );
    }

    // Wallet-frozen test hook. In real life this check would query the
    // wallet service; here we hard-code a phone that always fails so QA
    // can exercise the error path.
    if (customerPhone === FROZEN_WALLET_PHONE) {
      appendAuditLog({
        actorId: ctx.actor.id,
        actorRole: "agent",
        action: "transaction_failed",
        targetType: "transaction",
        targetId: "n/a",
        metadata: {
          reason: "CUSTOMER_WALLET_FROZEN",
          customerPhone,
          amountMinor,
        },
      });
      return HttpResponse.json(
        {
          error: {
            code: "CUSTOMER_WALLET_FROZEN",
            message:
              "This customer's wallet is frozen. Ask them to contact Lyfe support.",
          },
        },
        { status: 422 },
      );
    }

    if (ctx.actor.floatBalance < amountMinor) {
      appendAuditLog({
        actorId: ctx.actor.id,
        actorRole: "agent",
        action: "transaction_failed",
        targetType: "transaction",
        targetId: "n/a",
        metadata: {
          reason: "INSUFFICIENT_FLOAT",
          customerPhone,
          amountMinor,
        },
      });
      return HttpResponse.json(
        {
          error: {
            code: "INSUFFICIENT_FLOAT",
            message: "Your float balance is lower than the requested amount.",
          },
        },
        { status: 422 },
      );
    }

    const tx = createTransaction({
      agentId: ctx.actor.id,
      customerPhone,
      countryCode:
        typeof body.countryCode === "string" ? body.countryCode : "+220",
      amount: amountMinor,
      type,
    });
    updateAgent(ctx.actor.id, {
      floatBalance: ctx.actor.floatBalance - amountMinor,
    });
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "agent",
      action: "transaction_created",
      targetType: "transaction",
      targetId: tx.id,
      metadata: { amountMinor, customerPhone, type },
    });
    return HttpResponse.json(tx, { status: 201 });
  }),

  // Admin-only: full transaction feed across all agents. Supports the same
  // filter / sort / paginate contract as the agent-scoped endpoint, plus an
  // `agentId` filter for drilling into a specific operator.
  http.get(`${API_BASE}/admin/transactions`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const url = new URL(request.url);
    const agentId = url.searchParams.get("agentId");
    const scoped = agentId
      ? transactions.filter((t) => t.agentId === agentId)
      : transactions;
    const page = filterSortPaginate(scoped, url, { pageSize: 25 });
    return HttpResponse.json({
      items: page.items.map((tx) => ({
        ...tx,
        agentName: findAgentById(tx.agentId)?.fullName ?? null,
      })),
      total: page.total,
    });
  }),
];

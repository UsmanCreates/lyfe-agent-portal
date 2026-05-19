import { http, HttpResponse } from "msw";

import {
  admins,
  agents,
  appendAuditLog,
  auditLog,
  createAdminRecord,
  createInviteToken,
  deleteAdminById,
  findAdminById,
  findAgentById,
  findKycByAgentId,
  transactions,
  updateAgent,
} from "../db";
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

export const adminHandlers = [
  http.get(`${API_BASE}/admin/agents`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.toLowerCase().trim();
    const status = url.searchParams.get("status");
    const kyc = url.searchParams.get("kyc");
    let items = agents;
    if (q) {
      items = items.filter(
        (a) =>
          a.fullName.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.phone.includes(q) ||
          a.agencyName.toLowerCase().includes(q),
      );
    }
    if (status) items = items.filter((a) => a.status === status);
    if (kyc) items = items.filter((a) => a.kycStatus === kyc);
    return HttpResponse.json({ items, total: items.length });
  }),

  http.get(`${API_BASE}/admin/agents/:id`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const agent = findAgentById(String(params.id));
    if (!agent) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(agent);
  }),

  // Admins create new agents by issuing an invite. The agent finishes
  // onboarding via the /accept-invite/[token] flow. The optional
  // `agencyName` field is recorded in the audit log as a hint but isn't
  // bound to the invite token — the agent supplies the canonical agency
  // name when they accept.
  http.post(`${API_BASE}/admin/agents/invite`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const body = await safeJson(request);
    const email = String(body.email ?? "").trim();
    const agencyName =
      typeof body.agencyName === "string" ? body.agencyName.trim() : "";
    if (!email) {
      return HttpResponse.json(
        { error: { code: "INVALID_INPUT", message: "email is required." } },
        { status: 400 },
      );
    }
    const invite = createInviteToken(email, "agent");
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_invited_agent",
      targetType: "invite",
      targetId: invite.token,
      metadata: agencyName ? { email, agencyName } : { email },
    });
    return HttpResponse.json(invite, { status: 201 });
  }),

  http.post(`${API_BASE}/admin/agents/:id/block`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const body = await safeJson(request);
    const reason = typeof body.reason === "string" ? body.reason : undefined;
    const id = String(params.id);
    const updated = updateAgent(id, { status: "blocked" });
    if (!updated) return new HttpResponse(null, { status: 404 });
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_blocked_agent",
      targetType: "agent",
      targetId: id,
      metadata: reason ? { reason } : undefined,
    });
    return HttpResponse.json(updated);
  }),

  // Credit (positive delta) or debit (negative) an agent's float balance.
  // `reason` is required so the audit log captures *why*, not just the amount.
  http.post(`${API_BASE}/admin/agents/:id/float-adjust`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const body = await safeJson(request);
    const delta = Number(body.delta);
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!Number.isFinite(delta) || delta === 0 || !reason) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message:
              "Non-zero integer `delta` (minor units) and a non-empty `reason` are required.",
          },
        },
        { status: 400 },
      );
    }
    const id = String(params.id);
    const agent = findAgentById(id);
    if (!agent) return new HttpResponse(null, { status: 404 });
    if (agent.floatBalance + delta < 0) {
      return HttpResponse.json(
        {
          error: {
            code: "INSUFFICIENT_FLOAT",
            message: "Adjustment would push the agent's float below zero.",
          },
        },
        { status: 422 },
      );
    }
    const updated = updateAgent(id, {
      floatBalance: agent.floatBalance + delta,
    });
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_adjusted_float",
      targetType: "agent",
      targetId: id,
      metadata: { delta, reason },
    });
    return HttpResponse.json(updated);
  }),

  http.post(`${API_BASE}/admin/agents/:id/unblock`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const id = String(params.id);
    const updated = updateAgent(id, { status: "active" });
    if (!updated) return new HttpResponse(null, { status: 404 });
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_unblocked_agent",
      targetType: "agent",
      targetId: id,
    });
    return HttpResponse.json(updated);
  }),

  http.get(`${API_BASE}/admin/admins`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    return HttpResponse.json({ items: admins, total: admins.length });
  }),

  // Create a new admin record + issue an invite they can use to set their
  // password. The admin exists in the directory immediately so they show
  // up in the admins list; they just can't sign in until they complete
  // the invite flow (or, in mocks, until someone seeds a credential for
  // them — kept simple intentionally).
  http.post(`${API_BASE}/admin/admins`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const body = await safeJson(request);
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const countryCode =
      typeof body.countryCode === "string" ? body.countryCode : "+220";
    if (!name || !email || !phone) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message: "name, email, and phone are required.",
          },
        },
        { status: 400 },
      );
    }
    const admin = createAdminRecord({
      name,
      email,
      phone,
      countryCode,
      createdBy: ctx.actor.id,
    });
    const invite = createInviteToken(email, "super_admin");
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_invited_admin",
      targetType: "admin",
      targetId: admin.id,
      metadata: { email, name, inviteToken: invite.token },
    });
    return HttpResponse.json({ admin, invite }, { status: 201 });
  }),

  // Remove an admin record. Refuses to delete the last admin so the
  // portal can never end up with nobody who can manage it.
  http.delete(`${API_BASE}/admin/admins/:id`, async ({ request, params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();
    const id = String(params.id);
    if (admins.length <= 1) {
      return HttpResponse.json(
        {
          error: {
            code: "LAST_ADMIN",
            message:
              "Cannot delete the last admin — at least one must remain.",
          },
        },
        { status: 422 },
      );
    }
    const removed = deleteAdminById(id);
    if (!removed) return new HttpResponse(null, { status: 404 });
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: "super_admin",
      action: "admin_deleted_admin",
      targetType: "admin",
      targetId: id,
      metadata: { name: removed.name, email: removed.email },
    });
    return new HttpResponse(null, { status: 204 });
  }),

  // Audit log with rich filters. The /audit-log UI hits this with:
  //   - actorId / targetId      single-subject scoping (per-agent panel)
  //   - actorRole               "agent" | "super_admin"
  //   - actions=a,b,c           comma-joined action filter
  //   - from / to               ISO timestamps (inclusive)
  //   - search                  matches against target id, action, or
  //                             stringified metadata
  //   - page / pageSize         pagination
  //
  // Items are enriched with `actorName` server-side so the table doesn't
  // need a second round-trip to resolve names.
  http.get(`${API_BASE}/admin/audit-log`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();

    const url = new URL(request.url);
    const actorId = url.searchParams.get("actorId");
    const targetId = url.searchParams.get("targetId");
    const actorRole = url.searchParams.get("actorRole");
    const actionsRaw = url.searchParams.get("actions") ?? "";
    const actions = actionsRaw.split(",").map((s) => s.trim()).filter(Boolean);
    const fromIso = url.searchParams.get("from");
    const toIso = url.searchParams.get("to");
    const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";

    // Support both page/pageSize and the legacy limit/offset shape so
    // older callers (agent-detail page) keep working without changes.
    const explicitPage = url.searchParams.get("page");
    const explicitPageSize = url.searchParams.get("pageSize");
    const page = explicitPage ? Math.max(1, Number(explicitPage)) : 1;
    const pageSize = explicitPageSize
      ? Math.max(1, Number(explicitPageSize))
      : Math.max(1, Number(url.searchParams.get("limit") ?? "50"));
    const offset = explicitPage
      ? (page - 1) * pageSize
      : Number(url.searchParams.get("offset") ?? "0");

    let items = auditLog as ReadonlyArray<(typeof auditLog)[number]>;
    if (actorId) items = items.filter((e) => e.actorId === actorId);
    if (targetId) items = items.filter((e) => e.targetId === targetId);
    if (actorRole) items = items.filter((e) => e.actorRole === actorRole);
    if (actions.length) items = items.filter((e) => actions.includes(e.action));
    if (fromIso) {
      const t = new Date(fromIso).getTime();
      if (Number.isFinite(t)) {
        items = items.filter((e) => new Date(e.timestamp).getTime() >= t);
      }
    }
    if (toIso) {
      const t = new Date(toIso).getTime();
      if (Number.isFinite(t)) {
        items = items.filter((e) => new Date(e.timestamp).getTime() <= t);
      }
    }
    if (search) {
      items = items.filter((e) => {
        if (e.targetId.toLowerCase().includes(search)) return true;
        if (e.action.toLowerCase().includes(search)) return true;
        if (e.metadata) {
          try {
            if (JSON.stringify(e.metadata).toLowerCase().includes(search)) {
              return true;
            }
          } catch {
            // fall through
          }
        }
        return false;
      });
    }

    return HttpResponse.json({
      items: items.slice(offset, offset + pageSize).map((e) => ({
        ...e,
        actorName:
          e.actorRole === "agent"
            ? findAgentById(e.actorId)?.fullName
            : findAdminById(e.actorId)?.name,
      })),
      total: items.length,
    });
  }),

  // The KYC submission tied to a specific agent — used by the admin's
  // agent-detail page so they can review documents without trawling the
  // wider /admin/kyc-queue feed.
  http.get(
    `${API_BASE}/admin/agents/:id/kyc`,
    async ({ request, params }) => {
      const fail = await chaos();
      if (fail) return fail;
      const ctx = getActor(request);
      if (!ctx) return unauthorized();
      if (ctx.kind !== "admin") return forbidden();
      const agentId = String(params.id);
      const kyc = findKycByAgentId(agentId);
      if (!kyc) return new HttpResponse(null, { status: 404 });
      return HttpResponse.json(kyc);
    },
  ),

  // Aggregate dashboard summary for the admin overview page. We compute
  // everything off the in-memory db so the same numbers always render
  // deterministically for the seeded corpus.
  http.get(`${API_BASE}/admin/overview`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const ctx = getActor(request);
    if (!ctx) return unauthorized();
    if (ctx.kind !== "admin") return forbidden();

    const now = new Date();
    const startOfDay = (d: Date) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const startOfToday = startOfDay(now);
    const startOfMonth = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
    ).getTime();

    const agentStats = {
      total: agents.length,
      active: agents.filter((a) => a.status === "active").length,
      blocked: agents.filter((a) => a.status === "blocked").length,
    };

    const floatTotal = agents.reduce((s, a) => s + a.floatBalance, 0);

    const successful = transactions.filter((t) => t.status === "success");
    const todayTxs = successful.filter(
      (t) => new Date(t.createdAt).getTime() >= startOfToday,
    );

    // Daily volume — 30 days, oldest first, every day represented even if
    // empty so the line chart x-axis is contiguous.
    const dailyVolume: Array<{
      date: string;
      totalMinor: number;
      count: number;
    }> = [];
    for (let i = 29; i >= 0; i--) {
      const day = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - i,
      );
      const dayStart = day.getTime();
      const dayEnd = dayStart + 24 * 60 * 60 * 1000;
      const dayTxs = successful.filter((t) => {
        const ts = new Date(t.createdAt).getTime();
        return ts >= dayStart && ts < dayEnd;
      });
      dailyVolume.push({
        date: day.toISOString().slice(0, 10),
        totalMinor: dayTxs.reduce((s, t) => s + t.amount, 0),
        count: dayTxs.length,
      });
    }

    // Top agents by GMD volume since the 1st of the current month.
    const monthTxs = successful.filter(
      (t) => new Date(t.createdAt).getTime() >= startOfMonth,
    );
    const byAgent = new Map<string, { totalMinor: number; count: number }>();
    for (const tx of monthTxs) {
      const prev = byAgent.get(tx.agentId) ?? { totalMinor: 0, count: 0 };
      byAgent.set(tx.agentId, {
        totalMinor: prev.totalMinor + tx.amount,
        count: prev.count + 1,
      });
    }
    const topAgents = Array.from(byAgent.entries())
      .map(([agentId, v]) => ({
        agentId,
        agentName: findAgentById(agentId)?.fullName ?? "Unknown",
        totalMinor: v.totalMinor,
        count: v.count,
      }))
      .sort((a, b) => b.totalMinor - a.totalMinor)
      .slice(0, 10);

    return HttpResponse.json({
      agents: agentStats,
      float: { totalMinor: floatTotal },
      today: {
        count: todayTxs.length,
        totalMinor: todayTxs.reduce((s, t) => s + t.amount, 0),
      },
      dailyVolume,
      topAgents,
      recentActivity: auditLog.slice(0, 20),
    });
  }),
];

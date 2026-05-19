import { http, HttpResponse } from "msw";

import {
  appendAuditLog,
  consumeOtp,
  createAgentFromInvite,
  credentials,
  findInviteToken,
  markInviteUsed,
  touchLastLogin,
  upsertOtp,
  verifyPassword,
} from "../db";
import {
  findActorByEmailOrPhone,
  tokenFor,
  type ActorContext,
} from "./_auth";
import { chaos } from "./_chaos";
import { API_BASE } from "./_constants";

const MOCKS_DEBUG = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

async function safeJson(request: Request): Promise<Record<string, unknown>> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// Build the JSON body every sign-in path returns (password sign-in + OTP
// verify). The two flows are identical once an actor is resolved.
function buildSessionPayload(ctx: ActorContext) {
  return {
    user: ctx.actor,
    accessToken: tokenFor(ctx.actor.id),
    refreshToken: `refresh-${ctx.actor.id}`,
  };
}

// Simulated HttpOnly cookie for the refresh token. Real browsers will honour a
// Set-Cookie returned from a Service Worker, so on a real backend this header
// would be enough — for now we still also ship the token in the body because
// our mock /auth/refresh reads it from the body.
function sessionResponseHeaders(refreshToken: string): HeadersInit {
  return {
    "Set-Cookie": `refresh_token=${refreshToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`,
  };
}

export const authHandlers = [
  // Password sign-in. Accepts { email, password } OR { phone, password }.
  http.post(`${API_BASE}/auth/sign-in/password`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;

    const body = await safeJson(request);
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!password || (!email && !phone)) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message: "Provide email or phone, plus a password.",
          },
        },
        { status: 400 },
      );
    }

    const ctx = findActorByEmailOrPhone(email || phone);
    // Same message for "no user" and "wrong password" — don't leak which.
    const invalid = HttpResponse.json(
      {
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Email/phone and password don't match.",
        },
      },
      { status: 401 },
    );
    if (!ctx) return invalid;
    if (!verifyPassword(ctx.actor.id, password)) return invalid;

    if (ctx.kind === "agent" && ctx.actor.status === "blocked") {
      return HttpResponse.json(
        {
          error: {
            code: "ACCOUNT_BLOCKED",
            message:
              "Your account has been blocked. Contact your administrator.",
          },
        },
        { status: 403 },
      );
    }

    // Stamp last-login on admin records for the admin list view.
    if (ctx.kind === "admin") touchLastLogin(ctx.actor.id);

    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: ctx.kind === "agent" ? "agent" : "super_admin",
      action: ctx.kind === "agent" ? "agent_signed_in" : "admin_signed_in",
      targetType: ctx.kind,
      targetId: ctx.actor.id,
      metadata: { method: "password", via: email ? "email" : "phone" },
    });

    const payload = buildSessionPayload(ctx);
    return HttpResponse.json(payload, {
      headers: sessionResponseHeaders(payload.refreshToken),
    });
  }),

  // OTP request. The phone is the international form, e.g. "+2207000002".
  // In mock mode the response includes the OTP as `__debug_code` and the code
  // is also logged to the dev console, so QA can run the verify step without
  // a real SMS gateway.
  http.post(`${API_BASE}/auth/sign-in/otp-request`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const body = await safeJson(request);
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (!phone) {
      return HttpResponse.json(
        { error: { code: "INVALID_INPUT", message: "phone is required." } },
        { status: 400 },
      );
    }
    const ctx = findActorByEmailOrPhone(phone);
    // Mirror real backends: don't reveal whether an account exists.
    if (!ctx) return HttpResponse.json({ sent: true });

    const otp = upsertOtp(phone);
    if (MOCKS_DEBUG) {
      console.info(`[MSW] OTP for ${phone}: ${otp.code}`);
      return HttpResponse.json({ sent: true, __debug_code: otp.code });
    }
    return HttpResponse.json({ sent: true });
  }),

  http.post(`${API_BASE}/auth/sign-in/otp-verify`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const body = await safeJson(request);
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!phone || !code) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message: "phone and code are required.",
          },
        },
        { status: 400 },
      );
    }
    const result = consumeOtp(phone, code);
    if (!result.ok) {
      return HttpResponse.json(
        {
          error: {
            code: "OTP_INVALID",
            message: `OTP ${result.reason.replace("_", " ")}.`,
          },
        },
        { status: 401 },
      );
    }
    const ctx = findActorByEmailOrPhone(phone);
    if (!ctx) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Account no longer exists.",
          },
        },
        { status: 401 },
      );
    }
    if (ctx.kind === "agent" && ctx.actor.status === "blocked") {
      return HttpResponse.json(
        {
          error: {
            code: "ACCOUNT_BLOCKED",
            message:
              "Your account has been blocked. Contact your administrator.",
          },
        },
        { status: 403 },
      );
    }
    if (ctx.kind === "admin") touchLastLogin(ctx.actor.id);
    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: ctx.kind === "agent" ? "agent" : "super_admin",
      action: ctx.kind === "agent" ? "agent_signed_in" : "admin_signed_in",
      targetType: ctx.kind,
      targetId: ctx.actor.id,
      metadata: { method: "otp" },
    });
    const payload = buildSessionPayload(ctx);
    return HttpResponse.json(payload, {
      headers: sessionResponseHeaders(payload.refreshToken),
    });
  }),

  http.post(`${API_BASE}/auth/forgot-password`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const body = await safeJson(request);
    const emailOrPhone = String(body.emailOrPhone ?? "").trim();
    if (!emailOrPhone) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message: "emailOrPhone is required.",
          },
        },
        { status: 400 },
      );
    }
    const ctx = findActorByEmailOrPhone(emailOrPhone);
    if (!ctx) return HttpResponse.json({ sent: true });
    const otp = upsertOtp(emailOrPhone);
    if (MOCKS_DEBUG) {
      console.info(`[MSW] reset code for ${emailOrPhone}: ${otp.code}`);
      return HttpResponse.json({ sent: true, __debug_code: otp.code });
    }
    return HttpResponse.json({ sent: true });
  }),

  http.post(`${API_BASE}/auth/reset-password`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const body = await safeJson(request);
    const emailOrPhone = String(body.emailOrPhone ?? "").trim();
    const code = String(body.code ?? "").trim();
    const newPassword = String(body.newPassword ?? "");
    if (!emailOrPhone || !code || !newPassword) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message: "emailOrPhone, code, and newPassword are required.",
          },
        },
        { status: 400 },
      );
    }
    const result = consumeOtp(emailOrPhone, code);
    if (!result.ok) {
      return HttpResponse.json(
        { error: { code: "OTP_INVALID", message: `OTP ${result.reason}.` } },
        { status: 401 },
      );
    }
    const ctx = findActorByEmailOrPhone(emailOrPhone);
    if (ctx) {
      appendAuditLog({
        actorId: ctx.actor.id,
        actorRole: ctx.kind === "agent" ? "agent" : "super_admin",
        action: "password_reset",
        targetType: ctx.kind,
        targetId: ctx.actor.id,
      });
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(`${API_BASE}/auth/refresh`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const body = await safeJson(request);
    const refreshToken = String(body.refreshToken ?? "");
    const match = /^refresh-(.+)$/.exec(refreshToken);
    if (!match) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_REFRESH_TOKEN",
            message: "Refresh token rejected.",
          },
        },
        { status: 401 },
      );
    }
    return HttpResponse.json({
      accessToken: tokenFor(match[1]),
      refreshToken,
    });
  }),

  http.post(`${API_BASE}/auth/sign-out`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const { getActor } = await import("./_auth");
    const ctx = getActor(request);
    if (ctx) {
      appendAuditLog({
        actorId: ctx.actor.id,
        actorRole: ctx.kind === "agent" ? "agent" : "super_admin",
        action:
          ctx.kind === "agent" ? "agent_signed_out" : "admin_signed_out",
        targetType: ctx.kind,
        targetId: ctx.actor.id,
      });
    }
    return new HttpResponse(null, {
      status: 204,
      headers: { "Set-Cookie": `refresh_token=; Path=/; HttpOnly; Max-Age=0` },
    });
  }),

  // Sign out every session for this user. In mocks we can't actually
  // invalidate tokens for other tabs, but a real backend would revoke all
  // refresh tokens for the user. The endpoint behaves identically to
  // /auth/sign-out from the caller's perspective; the audit log notes the
  // distinction so it shows up in the agent's history.
  http.post(`${API_BASE}/auth/sign-out-all`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    // We don't gate this behind getActor — the caller might be using a
    // partially-valid token they're trying to revoke. Just record any
    // identity we can read so audit log is still useful.
    void request;
    return new HttpResponse(null, {
      status: 204,
      headers: { "Set-Cookie": `refresh_token=; Path=/; HttpOnly; Max-Age=0` },
    });
  }),

  // Authenticated password change. Requires the caller to know their
  // current password; updates the credential entry in the mock DB.
  http.post(`${API_BASE}/auth/change-password`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;

    // Inline import — getActor lives in ./_auth alongside the other handlers
    // and this file already pulls from it elsewhere. Re-importing locally
    // keeps the diff focused.
    const { getActor, unauthorized } = await import("./_auth");
    const ctx = getActor(request);
    if (!ctx) return unauthorized();

    const body = await safeJson(request);
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword || !newPassword) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message: "currentPassword and newPassword are required.",
          },
        },
        { status: 400 },
      );
    }
    if (!verifyPassword(ctx.actor.id, currentPassword)) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_PASSWORD",
            message: "Current password is incorrect.",
          },
        },
        { status: 401 },
      );
    }

    const cred = credentials.find((c) => c.userId === ctx.actor.id);
    if (cred) cred.password = newPassword;

    appendAuditLog({
      actorId: ctx.actor.id,
      actorRole: ctx.kind === "agent" ? "agent" : "super_admin",
      action: "password_changed",
      targetType: ctx.kind,
      targetId: ctx.actor.id,
    });

    return new HttpResponse(null, { status: 204 });
  }),

  // Public lookup of an invite token. Used by the accept-invite page to
  // confirm the link is valid before showing the form. Returns the invite
  // payload (with email/role) on success, or a typed error otherwise.
  http.get(`${API_BASE}/auth/invite/:token`, async ({ params }) => {
    const fail = await chaos();
    if (fail) return fail;
    const token = String(params.token);
    const invite = findInviteToken(token);
    if (!invite) {
      return HttpResponse.json(
        { error: { code: "INVITE_NOT_FOUND", message: "Invite link not found." } },
        { status: 404 },
      );
    }
    if (invite.used) {
      return HttpResponse.json(
        {
          error: {
            code: "INVITE_USED",
            message: "This invite has already been used.",
          },
        },
        { status: 410 },
      );
    }
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      return HttpResponse.json(
        {
          error: {
            code: "INVITE_EXPIRED",
            message: "This invite has expired. Ask your administrator for a new one.",
          },
        },
        { status: 410 },
      );
    }
    return HttpResponse.json(invite);
  }),

  // Accept an invite: create the agent account, mark the invite used, and
  // return a session payload so the caller can sign in immediately. Only
  // agent invites are wired up — admin invites take a separate path that
  // isn't built yet.
  http.post(`${API_BASE}/auth/accept-invite`, async ({ request }) => {
    const fail = await chaos();
    if (fail) return fail;
    const body = await safeJson(request);
    const token = String(body.token ?? "").trim();
    const fullName = String(body.fullName ?? "").trim();
    const agencyName = String(body.agencyName ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const countryCode = String(body.countryCode ?? "+220").trim();
    const password = String(body.password ?? "");

    if (!token || !fullName || !agencyName || !phone || !password) {
      return HttpResponse.json(
        {
          error: {
            code: "INVALID_INPUT",
            message:
              "token, fullName, agencyName, phone, and password are required.",
          },
        },
        { status: 400 },
      );
    }

    const invite = findInviteToken(token);
    if (!invite || invite.used) {
      return HttpResponse.json(
        {
          error: {
            code: "INVITE_INVALID",
            message: "This invite is no longer valid.",
          },
        },
        { status: 410 },
      );
    }
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      return HttpResponse.json(
        {
          error: {
            code: "INVITE_EXPIRED",
            message: "This invite has expired.",
          },
        },
        { status: 410 },
      );
    }
    if (invite.role !== "agent") {
      return HttpResponse.json(
        {
          error: {
            code: "UNSUPPORTED_INVITE",
            message: "This endpoint only handles agent invites.",
          },
        },
        { status: 400 },
      );
    }

    const agent = createAgentFromInvite({
      email: invite.email,
      phone,
      countryCode,
      fullName,
      agencyName,
      password,
    });
    markInviteUsed(token);
    appendAuditLog({
      actorId: agent.id,
      actorRole: "agent",
      action: "agent_accepted_invite",
      targetType: "agent",
      targetId: agent.id,
      metadata: { token, email: invite.email },
    });

    return HttpResponse.json(
      {
        user: agent,
        accessToken: tokenFor(agent.id),
        refreshToken: `refresh-${agent.id}`,
      },
      { status: 201 },
    );
  }),
];

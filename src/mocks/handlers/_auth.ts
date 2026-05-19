import { HttpResponse } from "msw";

import {
  admins,
  agents,
  findAdminById,
  findAgentById,
  type Admin,
  type Agent,
} from "../db";

// Mock tokens are intentionally just the user's id. Real auth will issue
// signed JWTs, but for development we want the Authorization header to be
// trivial to inspect.
export function tokenFor(userId: string): string {
  return userId;
}

export type ActorContext =
  | { kind: "agent"; actor: Agent }
  | { kind: "admin"; actor: Admin };

export function getActor(request: Request): ActorContext | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const id = match[1].trim();
  const agent = findAgentById(id);
  if (agent) return { kind: "agent", actor: agent };
  const admin = findAdminById(id);
  if (admin) return { kind: "admin", actor: admin };
  return null;
}

export function unauthorized(): Response {
  return HttpResponse.json(
    { error: { code: "UNAUTHORIZED", message: "Missing or invalid token." } },
    { status: 401 },
  );
}

export function forbidden(): Response {
  return HttpResponse.json(
    { error: { code: "FORBIDDEN", message: "Not allowed to perform this action." } },
    { status: 403 },
  );
}

// Matches `value` against email, local phone, or international phone
// (countryCode + phone). The user-facing forms send the international form
// for phone sign-in (e.g. "+2207000002"), but other callers may pass the
// shorter local form, so we accept both.
export function findActorByEmailOrPhone(
  value: string,
): ActorContext | null {
  const v = value.trim();
  const vLower = v.toLowerCase();
  const matches = (item: { email: string; phone: string; countryCode: string }) =>
    item.email.toLowerCase() === vLower ||
    item.phone === v ||
    item.countryCode + item.phone === v;
  const agent = agents.find(matches);
  if (agent) return { kind: "agent", actor: agent };
  const admin = admins.find(matches);
  if (admin) return { kind: "admin", actor: admin };
  return null;
}

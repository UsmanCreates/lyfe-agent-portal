// In-memory mock data store used by the MSW handlers in development.
//
// Every value lives in module-scoped arrays; there is no localStorage. The
// store resets on every page reload, which is intentional — we want repeatable
// mock behaviour for development and testing.
//
// Money is stored as integers in minor units (1 GMD = 100 bututs).

import type {
  Admin,
  Agent,
  AuditLogEntry,
  Invite as InviteToken,
  KycStatus,
  KycSubmission,
  Role,
  Transaction,
  TransactionStatus,
  TransactionType,
} from "@/types";

export type { Admin, Agent, AuditLogEntry, KycSubmission, Role, Transaction };

// OTP codes are only ever needed inside the mock layer.
export interface OtpCode {
  phoneOrEmail: string;
  code: string;
  expiresAt: string;
  attempts: number;
}

// ---------- Helpers used at seed-time ----------

const NOW = Date.now();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function isoDaysAgo(days: number, jitterHours = 0): string {
  const jitter = (Math.random() * 2 - 1) * jitterHours * HOUR;
  return new Date(NOW - days * DAY + jitter).toISOString();
}

function pad(n: number, len: number): string {
  return String(n).padStart(len, "0");
}

function makeReference(date: Date, seq: number): string {
  const yyyymmdd =
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1, 2) +
    pad(date.getUTCDate(), 2);
  return `LYF-${yyyymmdd}-${pad(seq, 6)}`;
}

// ---------- Seed data ----------

export const admins: Admin[] = [
  {
    id: "admin-root",
    email: "admin@lyfe.gm",
    phone: "7000001",
    countryCode: "+220",
    name: "Root Super Admin",
    role: "super_admin",
    createdAt: isoDaysAgo(120),
  },
];

export const agents: Agent[] = [
  {
    id: "agent-001",
    email: "agent@lyfe.gm",
    phone: "7000002",
    countryCode: "+220",
    fullName: "Fatou Ceesay",
    agencyName: "Ceesay Mobile Money",
    agencyAddress: "Kairaba Avenue, Serrekunda",
    role: "agent",
    status: "active",
    kycStatus: "approved",
    floatBalance: 25_000_00, // 25,000 GMD
    createdAt: isoDaysAgo(45),
    updatedAt: isoDaysAgo(2),
  },
  {
    id: "agent-002",
    email: "newagent@lyfe.gm",
    phone: "7000003",
    countryCode: "+220",
    fullName: "Modou Jallow",
    agencyName: "Jallow Telecoms",
    agencyAddress: "Banjul High Street, Banjul",
    role: "agent",
    status: "active",
    kycStatus: "pending",
    floatBalance: 5_000_00,
    createdAt: isoDaysAgo(8),
    updatedAt: isoDaysAgo(1),
  },
  {
    id: "agent-003",
    email: "blocked@lyfe.gm",
    phone: "7000004",
    countryCode: "+220",
    fullName: "Isatou Bah",
    agencyName: "Bah Top-Ups",
    agencyAddress: "Westfield Junction, Serrekunda",
    role: "agent",
    status: "blocked",
    kycStatus: "approved",
    floatBalance: 12_500_00,
    createdAt: isoDaysAgo(90),
    updatedAt: isoDaysAgo(15),
  },
];

// Passwords live in their own collection so the User type stays clean. Sign-in
// handlers look users up first, then verify the password against this map.
export interface Credential {
  userId: string;
  password: string;
}

export const credentials: Credential[] = [
  { userId: "admin-root", password: "Admin@123" },
  { userId: "agent-001", password: "Agent@123" },
  { userId: "agent-002", password: "Agent@123" },
  { userId: "agent-003", password: "Agent@123" },
];

export function verifyPassword(userId: string, password: string): boolean {
  const c = credentials.find((x) => x.userId === userId);
  return !!c && c.password === password;
}

function seedDocUrl(suffix: string): string {
  return `mock://uploads/seed-${suffix}`;
}

export const kycSubmissions: KycSubmission[] = [
  {
    id: "kyc-001",
    agentId: "agent-001",
    personal: {
      fullName: "Fatou Ceesay",
      dateOfBirth: "1988-04-12",
      gender: "female",
      nationality: "GM",
      residentialAddress: "12 Kairaba Avenue, Serrekunda",
    },
    agency: {
      agencyName: "Ceesay Mobile Money",
      agencyAddress: "Kairaba Avenue, Serrekunda",
      businessType: "physical",
      tin: "GM-TIN-0001",
    },
    documents: {
      primary: {
        type: "national_id",
        frontUrl: seedDocUrl("agent-001-id-front"),
        backUrl: seedDocUrl("agent-001-id-back"),
      },
      selfieUrl: seedDocUrl("agent-001-selfie"),
      supporting: {
        type: "utility_bill",
        url: seedDocUrl("agent-001-utility"),
      },
    },
    status: "approved",
    reviewedBy: "admin-root",
    reviewedAt: isoDaysAgo(40),
    submittedAt: isoDaysAgo(44),
  },
  {
    id: "kyc-002",
    agentId: "agent-002",
    personal: {
      fullName: "Modou Jallow",
      dateOfBirth: "1995-09-03",
      gender: "male",
      nationality: "GM",
      residentialAddress: "8 Banjul High Street, Banjul",
    },
    agency: {
      agencyName: "Jallow Telecoms",
      agencyAddress: "Banjul High Street, Banjul",
      businessType: "physical",
    },
    documents: {
      primary: {
        type: "national_id",
        frontUrl: seedDocUrl("agent-002-id-front"),
        backUrl: seedDocUrl("agent-002-id-back"),
      },
      selfieUrl: seedDocUrl("agent-002-selfie"),
    },
    status: "pending",
    submittedAt: isoDaysAgo(2),
  },
  {
    id: "kyc-003",
    agentId: "agent-003",
    personal: {
      fullName: "Isatou Bah",
      dateOfBirth: "1982-11-21",
      gender: "female",
      nationality: "GM",
      residentialAddress: "44 Westfield Junction, Serrekunda",
    },
    agency: {
      agencyName: "Bah Top-Ups",
      agencyAddress: "Westfield Junction, Serrekunda",
      businessType: "both",
      tin: "GM-TIN-0003",
    },
    documents: {
      primary: {
        type: "passport",
        frontUrl: seedDocUrl("agent-003-passport"),
      },
      selfieUrl: seedDocUrl("agent-003-selfie"),
      supporting: {
        type: "business_license",
        url: seedDocUrl("agent-003-license"),
      },
    },
    status: "approved",
    reviewedBy: "admin-root",
    reviewedAt: isoDaysAgo(88),
    submittedAt: isoDaysAgo(89),
  },
];

export const transactions: Transaction[] = buildTransactions();

function buildTransactions(): Transaction[] {
  const out: Transaction[] = [];
  const customerPhones = [
    "7711234",
    "3322987",
    "9988123",
    "7755432",
    "2266789",
    "3344521",
    "9911876",
    "7799654",
  ];
  const types: TransactionType[] = ["cash_deposit", "cash_deposit", "cash_deposit", "pull", "push"];
  const statuses: TransactionStatus[] = [
    "success",
    "success",
    "success",
    "success",
    "success",
    "success",
    "pending",
    "failed",
  ];
  const activeAgents = agents.filter((a) => a.status === "active");

  for (let i = 0; i < 30; i++) {
    const daysBack = Math.floor(Math.random() * 30);
    const ts = new Date(NOW - daysBack * DAY - Math.random() * DAY);
    const agent = activeAgents[i % activeAgents.length] ?? agents[0];
    const status = statuses[i % statuses.length];
    const type = types[i % types.length];
    const amountGmd = 50 + Math.floor(Math.random() * 4951);
    out.push({
      id: `txn-${pad(i + 1, 4)}`,
      agentId: agent.id,
      customerPhone: customerPhones[i % customerPhones.length],
      countryCode: "+220",
      amount: amountGmd * 100,
      currency: "GMD",
      type,
      status,
      referenceNumber: makeReference(ts, i + 1),
      createdAt: ts.toISOString(),
      failureReason:
        status === "failed" ? "Insufficient float on the receiving wallet" : undefined,
    });
  }
  // Newest first — matches a real ledger view.
  out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return out;
}

// Seeded audit log entries use the canonical action names defined in
// src/lib/audit-actions.ts. The strings are duplicated here rather than
// imported so this file stays MSW-isolated (no app code imports leaking
// into seed data).
export const auditLog: AuditLogEntry[] = [
  {
    id: "audit-001",
    actorId: "admin-root",
    actorRole: "super_admin",
    action: "admin_invited_agent",
    targetType: "agent",
    targetId: "agent-001",
    timestamp: isoDaysAgo(45),
  },
  {
    id: "audit-002",
    actorId: "admin-root",
    actorRole: "super_admin",
    action: "admin_kyc_approved",
    targetType: "kyc",
    targetId: "kyc-001",
    metadata: { agentId: "agent-001" },
    timestamp: isoDaysAgo(40),
  },
  {
    id: "audit-003",
    actorId: "admin-root",
    actorRole: "super_admin",
    action: "admin_invited_agent",
    targetType: "agent",
    targetId: "agent-002",
    timestamp: isoDaysAgo(8),
  },
  {
    id: "audit-004",
    actorId: "agent-002",
    actorRole: "agent",
    action: "agent_kyc_submitted",
    targetType: "kyc",
    targetId: "kyc-002",
    metadata: { agentId: "agent-002" },
    timestamp: isoDaysAgo(2),
  },
  {
    id: "audit-005",
    actorId: "admin-root",
    actorRole: "super_admin",
    action: "admin_invited_agent",
    targetType: "agent",
    targetId: "agent-003",
    timestamp: isoDaysAgo(90),
  },
  {
    id: "audit-006",
    actorId: "admin-root",
    actorRole: "super_admin",
    action: "admin_kyc_approved",
    targetType: "kyc",
    targetId: "kyc-003",
    metadata: { agentId: "agent-003" },
    timestamp: isoDaysAgo(88),
  },
  {
    id: "audit-007",
    actorId: "admin-root",
    actorRole: "super_admin",
    action: "admin_blocked_agent",
    targetType: "agent",
    targetId: "agent-003",
    metadata: { reason: "Suspicious activity flagged by compliance" },
    timestamp: isoDaysAgo(15),
  },
  {
    id: "audit-008",
    actorId: "agent-001",
    actorRole: "agent",
    action: "transaction_created",
    targetType: "transaction",
    targetId: "txn-0001",
    timestamp: isoDaysAgo(1),
  },
  {
    id: "audit-009",
    actorId: "admin-root",
    actorRole: "super_admin",
    action: "admin_signed_in",
    targetType: "admin",
    targetId: "admin-root",
    timestamp: isoDaysAgo(0, 4),
  },
  {
    id: "audit-010",
    actorId: "agent-001",
    actorRole: "agent",
    action: "agent_signed_in",
    targetType: "agent",
    targetId: "agent-001",
    timestamp: isoDaysAgo(0, 2),
  },
];

export const otpCodes: OtpCode[] = [];

// Pre-seeded invite token so QA can exercise the accept-invite flow without
// first issuing one via the admin endpoints. Real invites are created via
// POST /admin/agents (handled in admin.handlers.ts).
export const inviteTokens: InviteToken[] = [
  {
    token: "demo-invite-token",
    email: "newhire@lyfe.gm",
    role: "agent",
    expiresAt: new Date(NOW + 7 * DAY).toISOString(),
    used: false,
  },
];

// ---------- Lookup helpers ----------

export function findAgentById(id: string): Agent | undefined {
  return agents.find((a) => a.id === id);
}

export function findAgentByEmailOrPhone(value: string): Agent | undefined {
  const v = value.trim().toLowerCase();
  return agents.find(
    (a) => a.email.toLowerCase() === v || a.phone === value.trim(),
  );
}

export function findAdminById(id: string): Admin | undefined {
  return admins.find((a) => a.id === id);
}

let adminCounter = admins.length;

// Creates a new super-admin record. Has no password — the admin uses the
// returned invite token (issued by the caller) to set one.
export function createAdminRecord(input: {
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  createdBy: string;
}): Admin {
  adminCounter += 1;
  const admin: Admin = {
    id: `admin-${pad(adminCounter, 3)}`,
    name: input.name,
    email: input.email,
    phone: input.phone,
    countryCode: input.countryCode,
    role: "super_admin",
    createdAt: new Date().toISOString(),
    createdBy: input.createdBy,
  };
  admins.push(admin);
  return admin;
}

export function deleteAdminById(id: string): Admin | undefined {
  const idx = admins.findIndex((a) => a.id === id);
  if (idx === -1) return undefined;
  const [removed] = admins.splice(idx, 1);
  return removed;
}

// Stamps lastLoginAt on the supplied actor when it's an admin. No-op for
// agents — we don't track last-login for them yet.
export function touchLastLogin(userId: string): void {
  const admin = findAdminById(userId);
  if (admin) admin.lastLoginAt = new Date().toISOString();
}

export function findAdminByEmailOrPhone(value: string): Admin | undefined {
  const v = value.trim().toLowerCase();
  return admins.find(
    (a) => a.email.toLowerCase() === v || a.phone === value.trim(),
  );
}

export function findKycByAgentId(agentId: string): KycSubmission | undefined {
  return kycSubmissions.find((k) => k.agentId === agentId);
}

export function listTransactionsByAgent(
  agentId: string,
  opts: { limit?: number; offset?: number } = {},
): { items: Transaction[]; total: number } {
  const all = transactions.filter((t) => t.agentId === agentId);
  const offset = opts.offset ?? 0;
  const limit = opts.limit ?? 20;
  return { items: all.slice(offset, offset + limit), total: all.length };
}

export function findTransactionById(id: string): Transaction | undefined {
  return transactions.find((t) => t.id === id);
}

// ---------- Mutating helpers ----------

let txCounter = transactions.length;

export function createTransaction(input: {
  agentId: string;
  customerPhone: string;
  countryCode?: string;
  amount: number;
  type?: TransactionType;
}): Transaction {
  txCounter += 1;
  const now = new Date();
  const tx: Transaction = {
    id: `txn-${pad(txCounter, 4)}`,
    agentId: input.agentId,
    customerPhone: input.customerPhone,
    countryCode: input.countryCode ?? "+220",
    amount: input.amount,
    currency: "GMD",
    type: input.type ?? "cash_deposit",
    status: "success",
    referenceNumber: makeReference(now, txCounter),
    createdAt: now.toISOString(),
  };
  transactions.unshift(tx);
  return tx;
}

export function updateAgent(
  id: string,
  patch: Partial<Omit<Agent, "id" | "role" | "createdAt">>,
): Agent | undefined {
  const agent = findAgentById(id);
  if (!agent) return undefined;
  Object.assign(agent, patch, { updatedAt: new Date().toISOString() });
  return agent;
}

export function setKycStatus(
  agentId: string,
  status: KycStatus,
  reviewerId: string,
  rejectionReason?: string,
): KycSubmission | undefined {
  const kyc = findKycByAgentId(agentId);
  if (!kyc) return undefined;
  kyc.status = status;
  kyc.reviewedBy = reviewerId;
  kyc.reviewedAt = new Date().toISOString();
  kyc.rejectionReason = rejectionReason;
  const agent = findAgentById(agentId);
  if (agent) {
    agent.kycStatus = status;
    agent.updatedAt = new Date().toISOString();
  }
  return kyc;
}

export function findKycById(id: string): KycSubmission | undefined {
  return kycSubmissions.find((k) => k.id === id);
}

// Admin endpoints use submission id (`kyc-xxx`) in the URL; this is the
// submission-id-keyed flavour of setKycStatus.
export function setKycStatusBySubmissionId(
  submissionId: string,
  status: KycStatus,
  reviewerId: string,
  rejectionReason?: string,
): KycSubmission | undefined {
  const kyc = findKycById(submissionId);
  if (!kyc) return undefined;
  return setKycStatus(kyc.agentId, status, reviewerId, rejectionReason);
}

// ---------- Mock file uploads ----------
//
// MSW intercepts the upload but obviously can't write to disk. We mint
// `mock://uploads/<uuid>` strings so consumers see a consistent fake URL
// shape that won't clash with any real URL.
export function mockUploadUrl(): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `mock://uploads/${id}`;
}

// ---------- Agent creation (from invite acceptance) ----------

let agentCounter = agents.length;

export function createAgentFromInvite(input: {
  email: string;
  phone: string;
  countryCode: string;
  fullName: string;
  agencyName: string;
  password: string;
}): Agent {
  agentCounter += 1;
  const now = new Date().toISOString();
  const id = `agent-${pad(agentCounter, 3)}`;
  const agent: Agent = {
    id,
    email: input.email,
    phone: input.phone,
    countryCode: input.countryCode,
    fullName: input.fullName,
    agencyName: input.agencyName,
    agencyAddress: "",
    role: "agent",
    status: "active",
    // Fresh agents need to complete KYC before they can use the app. We use
    // `pending` here even though no submission exists yet — the /kyc page
    // checks for an actual submission and shows the wizard when there isn't
    // one.
    kycStatus: "pending",
    floatBalance: 0,
    createdAt: now,
    updatedAt: now,
  };
  agents.push(agent);
  credentials.push({ userId: id, password: input.password });
  return agent;
}

export function markInviteUsed(token: string): InviteToken | undefined {
  const invite = findInviteToken(token);
  if (!invite) return undefined;
  invite.used = true;
  return invite;
}

// ---------- KYC submission creation/reset ----------

let kycCounter = kycSubmissions.length;

export function upsertKycSubmission(
  agentId: string,
  data: Omit<KycSubmission, "id" | "agentId" | "status" | "submittedAt"> & {
    status?: KycStatus;
  },
): KycSubmission {
  const existing = findKycByAgentId(agentId);
  const now = new Date().toISOString();
  if (existing) {
    existing.personal = data.personal;
    existing.agency = data.agency;
    existing.documents = data.documents;
    existing.status = data.status ?? "pending";
    existing.submittedAt = now;
    existing.rejectionReason = undefined;
    existing.reviewedBy = undefined;
    existing.reviewedAt = undefined;
    return existing;
  }
  kycCounter += 1;
  const fresh: KycSubmission = {
    id: `kyc-${pad(kycCounter, 3)}`,
    agentId,
    personal: data.personal,
    agency: data.agency,
    documents: data.documents,
    status: data.status ?? "pending",
    submittedAt: now,
  };
  kycSubmissions.push(fresh);
  return fresh;
}

let auditCounter = auditLog.length;

export function appendAuditLog(
  entry: Omit<AuditLogEntry, "id" | "timestamp">,
): AuditLogEntry {
  auditCounter += 1;
  const full: AuditLogEntry = {
    id: `audit-${pad(auditCounter, 3)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  auditLog.unshift(full);
  return full;
}

export function upsertOtp(phoneOrEmail: string): OtpCode {
  const expiresAt = new Date(NOW + 5 * 60 * 1000).toISOString();
  // 6-digit numeric, deterministic-ish for easy QA: last 6 of timestamp.
  const code = String(Date.now()).slice(-6);
  const existing = otpCodes.find((o) => o.phoneOrEmail === phoneOrEmail);
  if (existing) {
    existing.code = code;
    existing.expiresAt = expiresAt;
    existing.attempts = 0;
    return existing;
  }
  const fresh: OtpCode = { phoneOrEmail, code, expiresAt, attempts: 0 };
  otpCodes.push(fresh);
  return fresh;
}

export function consumeOtp(
  phoneOrEmail: string,
  code: string,
): { ok: true } | { ok: false; reason: "not_found" | "expired" | "mismatch" } {
  const otp = otpCodes.find((o) => o.phoneOrEmail === phoneOrEmail);
  if (!otp) return { ok: false, reason: "not_found" };
  if (new Date(otp.expiresAt).getTime() < Date.now())
    return { ok: false, reason: "expired" };
  otp.attempts += 1;
  if (otp.code !== code) return { ok: false, reason: "mismatch" };
  // Single-use: remove after success.
  const idx = otpCodes.indexOf(otp);
  if (idx >= 0) otpCodes.splice(idx, 1);
  return { ok: true };
}

export function createInviteToken(
  email: string,
  role: Role,
  ttlMinutes = 60 * 24,
): InviteToken {
  const token = `inv-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
  const fresh: InviteToken = {
    token,
    email,
    role,
    expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString(),
    used: false,
  };
  inviteTokens.push(fresh);
  return fresh;
}

export function findInviteToken(token: string): InviteToken | undefined {
  return inviteTokens.find((t) => t.token === token);
}

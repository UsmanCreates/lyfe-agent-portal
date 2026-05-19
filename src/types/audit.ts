import type { Role } from "./user";

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorRole: Role;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
  // Joined server-side for convenience. Optional because old callers and
  // the per-target audit endpoint still return the unenriched shape.
  actorName?: string;
}

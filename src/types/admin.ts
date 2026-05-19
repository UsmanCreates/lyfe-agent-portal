import type { AuditLogEntry } from "./audit";

// Payload returned by GET /admin/overview. The admin dashboard renders
// directly from this shape.
export interface AdminOverview {
  agents: {
    total: number;
    active: number;
    blocked: number;
  };
  float: {
    totalMinor: number;
  };
  today: {
    count: number;
    totalMinor: number;
  };
  // 30 entries, oldest first. Days with no successful transactions are
  // included with zeroes so the line chart x-axis is contiguous.
  dailyVolume: ReadonlyArray<{
    date: string; // YYYY-MM-DD
    totalMinor: number;
    count: number;
  }>;
  // Top 10 agents by GMD volume month-to-date.
  topAgents: ReadonlyArray<{
    agentId: string;
    agentName: string;
    totalMinor: number;
    count: number;
  }>;
  recentActivity: ReadonlyArray<AuditLogEntry>;
}

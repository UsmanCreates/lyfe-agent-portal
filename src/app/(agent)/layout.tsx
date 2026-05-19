import type { Metadata } from "next";

import { AgentShell } from "@/components/agent/agent-shell";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Process deposits, review transactions, manage your profile.",
};

// Layout shared by all agent-role routes. Auth gating happens in
// src/middleware.ts; this layout just provides the visual chrome
// (top bar, sidebar/bottom nav).
export default function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AgentShell>{children}</AgentShell>;
}

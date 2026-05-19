import type { Metadata } from "next";

import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Admin",
  description: "Manage agents, KYC submissions, and audit logs.",
};

// Layout shared by all admin-role routes. Auth gating happens in
// src/middleware.ts; this layout just provides the visual chrome.
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}

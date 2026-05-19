import {
  ClipboardCheck,
  LayoutDashboard,
  ScrollText,
  Shield,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface AdminNavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

// Five destinations in the admin app. Mirrors the agent nav-items.ts layout
// so the shell can reuse the same components.
export const ADMIN_NAV_ITEMS: ReadonlyArray<AdminNavItem> = [
  { href: "/overview", label: "Overview", Icon: LayoutDashboard },
  { href: "/agents", label: "Agents", Icon: Users },
  { href: "/kyc-queue", label: "KYC Queue", Icon: ClipboardCheck },
  { href: "/admins", label: "Admins", Icon: Shield },
  { href: "/audit-log", label: "Audit Log", Icon: ScrollText },
];

export function isActiveAdminNav(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

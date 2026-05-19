import { Home, List, Plus, User, type LucideIcon } from "lucide-react";

// One source of truth for the four agent-app destinations. Both the desktop
// sidebar and the mobile bottom nav iterate this list, so adding a screen
// is a one-line change.
export interface AgentNavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

export const AGENT_NAV_ITEMS: ReadonlyArray<AgentNavItem> = [
  { href: "/dashboard", label: "Dashboard", Icon: Home },
  { href: "/deposit", label: "New Deposit", Icon: Plus },
  { href: "/transactions", label: "Transactions", Icon: List },
  { href: "/profile", label: "Profile", Icon: User },
];

// pathname.startsWith catches nested routes (e.g. /transactions/[id]) so a
// detail page still highlights its parent in the nav.
export function isActiveNav(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

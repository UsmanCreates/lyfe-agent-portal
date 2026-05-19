"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import { AGENT_NAV_ITEMS, isActiveNav } from "./nav-items";

// Mobile-only fixed bottom navigation. Always shows all four destinations
// as icon + label so the user can find their way back to the dashboard from
// anywhere. `pb-[env(safe-area-inset-bottom)]` keeps it clear of the iOS
// home indicator.
export function AgentBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Primary navigation"
    >
      <ul className="grid grid-cols-4">
        {AGENT_NAV_ITEMS.map((item) => {
          const active = isActiveNav(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 py-2 text-[11px] transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                <item.Icon className="h-5 w-5" aria-hidden />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

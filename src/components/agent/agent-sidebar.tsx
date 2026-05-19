"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { AGENT_NAV_ITEMS, isActiveNav } from "./nav-items";

// Desktop-only sidebar. Mobile uses AgentBottomNav instead. Collapsibility
// is intentional: a tighter layout suits operators on smaller laptop
// screens where every horizontal pixel matters when reviewing transactions.
export function AgentSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "hidden border-r bg-card transition-[width] duration-200 lg:flex lg:flex-col",
        collapsed ? "lg:w-[68px]" : "lg:w-[220px]",
      )}
      aria-label="Primary navigation"
    >
      <nav className="flex-1 space-y-1 p-2">
        {AGENT_NAV_ITEMS.map((item) => {
          const active = isActiveNav(pathname, item.href);
          const link = (
            <Link
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                collapsed && "justify-center px-2",
              )}
              aria-current={active ? "page" : undefined}
            >
              <item.Icon className="h-4 w-4 shrink-0" aria-hidden />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
          if (!collapsed) return <div key={item.href}>{link}</div>;
          // When collapsed, the label only appears on hover so users still
          // know what each icon is for.
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
      <div className="border-t p-2">
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "w-full text-muted-foreground",
            collapsed && "justify-center px-2",
          )}
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="mr-2 h-4 w-4" />
              Collapse
            </>
          )}
        </Button>
      </div>
    </aside>
  );
}

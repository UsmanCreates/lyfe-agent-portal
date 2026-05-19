"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import { ADMIN_NAV_ITEMS, isActiveAdminNav } from "./nav-items";

// Mobile hamburger drawer for the admin app. Replaces the bottom-nav
// pattern we use for agents — admins have five destinations (vs. four for
// agents) and tend to drill deep into detail pages, so a left-side drawer
// reads more naturally on narrow screens.
//
// The trigger renders only at lg- (sm + md). On lg+ the desktop sidebar
// is the navigation surface and the trigger stays hidden.
export function AdminMobileMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close on every route change so the drawer doesn't linger after
  // navigating. The Link components don't fire onOpenChange themselves.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open navigation"
          className="lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="border-b p-4 text-left">
          <SheetTitle className="text-sm font-medium">Navigation</SheetTitle>
        </SheetHeader>
        <nav className="space-y-1 p-2" aria-label="Admin navigation">
          {ADMIN_NAV_ITEMS.map((item) => {
            const active = isActiveAdminNav(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                <item.Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

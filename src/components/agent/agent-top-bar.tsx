import { Bell } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";

import { AgentAvatarMenu } from "./agent-avatar-menu";

// Sticky top bar shared by every authenticated screen. Optional `leading`
// slot is used by the admin shell to inject the mobile-only hamburger
// menu trigger; the agent shell never sets it (agents use a bottom nav).
//
// The notification bell is icon-only for now — wiring it up to a real
// feed is a separate task.
interface Props {
  leading?: React.ReactNode;
  homeHref?: string;
}

export function AgentTopBar({ leading, homeHref = "/dashboard" }: Props) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-background/80 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-2">
        {leading}
        <Link
          href={homeHref}
          className="flex items-center gap-2"
          aria-label="Lyfe home"
        >
          <Image
            src="/lyfe-logo.png"
            alt="Lyfe"
            width={32}
            height={32}
            priority
            className="rounded-md"
          />
          <span className="hidden text-sm font-semibold sm:inline">Lyfe</span>
        </Link>
      </div>
      <div className="flex items-center gap-1 sm:gap-2">
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          // Reachable but no behaviour wired up yet.
          className="relative"
        >
          <Bell className="h-[1.2rem] w-[1.2rem]" />
        </Button>
        <AgentAvatarMenu />
      </div>
    </header>
  );
}

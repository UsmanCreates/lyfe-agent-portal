import { TooltipProvider } from "@/components/ui/tooltip";

import { AgentBottomNav } from "./agent-bottom-nav";
import { AgentSidebar } from "./agent-sidebar";
import { AgentTopBar } from "./agent-top-bar";

// One wrapper that lays out the whole authenticated agent app:
//   - Top bar (sticky)
//   - Desktop: sidebar + main content
//   - Mobile: main content + fixed bottom nav
//
// `pb-20` on the content area keeps the last row from disappearing behind
// the mobile bottom nav.
export function AgentShell({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-screen flex-col bg-background">
        <AgentTopBar />
        <div className="flex flex-1">
          <AgentSidebar />
          <main className="flex-1 pb-20 lg:pb-0">{children}</main>
        </div>
        <AgentBottomNav />
      </div>
    </TooltipProvider>
  );
}

import { AgentTopBar } from "@/components/agent/agent-top-bar";
import { TooltipProvider } from "@/components/ui/tooltip";

import { AdminMobileMenu } from "./admin-mobile-menu";
import { AdminSidebar } from "./admin-sidebar";

// Top bar + sidebar (desktop) / hamburger drawer (mobile) + main column.
// We reuse AgentTopBar — same chrome on both roles — but pass a leading
// slot that mounts the AdminMobileMenu hamburger trigger. On lg+ the
// trigger hides and the sidebar takes over.
//
// We deliberately don't use a bottom nav for admins: they have five
// destinations (vs four for agents) and tend to drill deep, where a left
// drawer reads better than icon-row navigation.
export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-screen flex-col bg-background">
        <AgentTopBar homeHref="/overview" leading={<AdminMobileMenu />} />
        <div className="flex flex-1">
          <AdminSidebar />
          <main className="flex-1">{children}</main>
        </div>
      </div>
    </TooltipProvider>
  );
}

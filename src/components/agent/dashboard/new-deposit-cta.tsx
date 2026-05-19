import { ArrowRight, PlusCircle } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Big primary CTA between the stats and the recent-transactions table.
// Lives where the user's eye naturally lands after they've scanned the
// numbers above, so the "next deposit" action is one click away.
export function NewDepositCta() {
  return (
    <Card className="bg-primary text-primary-foreground">
      <div className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-primary-foreground/15 p-3">
            <PlusCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Start a new deposit</h2>
            <p className="text-sm opacity-90">
              Top up a customer wallet in seconds.
            </p>
          </div>
        </div>
        <Button asChild size="lg" variant="secondary" className="shrink-0">
          <Link href="/deposit">
            New Deposit
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}

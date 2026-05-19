import { Compass } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";

// Custom 404. Matches the auth-card aesthetic so users moving between
// authenticated and unauthenticated states see a consistent shell.
export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Image
            src="/lyfe-logo.png"
            alt="Lyfe"
            width={64}
            height={64}
            priority
            className="rounded-xl"
          />
        </div>
        <div className="rounded-lg border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
          <EmptyState
            icon={Compass}
            title="Page not found"
            description="We couldn't find what you were looking for. The link may be broken or the page may have moved."
            action={
              <Button asChild>
                <Link href="/">Take me home</Link>
              </Button>
            }
          />
        </div>
      </div>
    </div>
  );
}

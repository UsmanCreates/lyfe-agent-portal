import type { Metadata } from "next";
import Image from "next/image";

import { ThemeToggle } from "@/components/shared/theme-toggle";

// Per-route titles below override this; the description applies to the
// whole auth area.
export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the Lyfe agent portal.",
};

// Centered card shell for every unauthenticated route. The logo is a finished
// raster asset (white-on-black) — we don't try to retheme it, we just show it
// at a brand-sized square at the top of the card.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Image
            src="/lyfe-logo.png"
            alt="Lyfe"
            width={96}
            height={96}
            priority
            className="rounded-xl"
          />
        </div>
        <div className="rounded-lg border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}

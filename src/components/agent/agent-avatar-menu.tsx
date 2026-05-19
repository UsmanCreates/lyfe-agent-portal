"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/lib/toast";

import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/api/auth";
import { useAuthStore } from "@/stores/auth.store";
import { ApiError } from "@/types";

// Build "FC" from "Fatou Ceesay". Falls back to the first character of
// whatever's in `name` when there's no whitespace.
function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export function AgentAvatarMenu() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [pending, setPending] = useState(false);

  const displayName =
    user && user.role === "agent"
      ? user.fullName
      : user && user.role === "super_admin"
        ? user.name
        : "Agent";
  const initials = initialsFrom(displayName);

  async function handleSignOut() {
    setPending(true);
    try {
      await signOut();
    } catch (err) {
      // Network failure or already-expired token — clear local state anyway.
      // 401 is expected when the token is already invalid.
      if (err instanceof ApiError && err.status !== 401) {
        toast.error(`Sign-out request failed: ${err.message}`);
      }
    }
    useAuthStore.getState().clearSession();
    router.push("/sign-in");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 w-9 rounded-full p-0"
          aria-label="Account menu"
        >
          <Avatar className="h-9 w-9">
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col">
            <span className="text-sm font-medium">{displayName}</span>
            {user?.email && (
              <span className="truncate text-xs text-muted-foreground">
                {user.email}
              </span>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut} disabled={pending}>
          <LogOut className="mr-2 h-4 w-4" />
          {pending ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

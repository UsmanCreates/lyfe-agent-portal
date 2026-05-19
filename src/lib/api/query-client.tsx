"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

// Sensible defaults for a portal that reads from a single backend:
//   - 30s staleTime so quick tab switches don't refetch.
//   - One retry — enough to absorb a transient blip without making slow
//     networks feel slower. Real auth/4xx failures don't get retried because
//     the ApiError from our interceptor still surfaces synchronously.
//
// Auth rehydration used to live here; it now sits in MswProvider so the
// whole app has exactly one boot screen instead of two.
function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  // useState(initialiser) so the client is created exactly once per provider
  // instance, surviving Strict Mode's double-mount in dev.
  const [client] = useState(makeQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

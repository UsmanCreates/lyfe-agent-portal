import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { getMyAgent } from "@/lib/api/agents";
import type { Agent } from "@/types";

// Pulls the current agent fresh from the API. We use this rather than reading
// from useAuthStore directly because the agent's float balance changes after
// deposits — the store snapshot is taken at sign-in time and won't reflect
// those updates. React Query caches the result so every card on the
// dashboard shares one network call.
export function useMyAgent(): UseQueryResult<Agent> {
  return useQuery({
    queryKey: ["agents", "me"],
    queryFn: getMyAgent,
    staleTime: 30_000,
  });
}

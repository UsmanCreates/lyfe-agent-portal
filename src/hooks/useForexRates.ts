import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { getRates } from "@/lib/api/forex";
import type { ForexRates } from "@/types";

// Rates don't move that fast; refreshing every 5 minutes keeps the
// dashboard's indicative line "live" without hammering the FX endpoint.
const FOREX_STALE_TIME_MS = 5 * 60 * 1000;

export function useForexRates(): UseQueryResult<ForexRates> {
  return useQuery({
    queryKey: ["forex", "rates"],
    queryFn: getRates,
    staleTime: FOREX_STALE_TIME_MS,
  });
}

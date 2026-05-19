import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import {
  listMyTransactions,
  type ListMyTransactionsParams,
} from "@/lib/api/transactions";
import type { Paginated, Transaction } from "@/types";

export function useMyTransactions(
  params: ListMyTransactionsParams = {},
): UseQueryResult<Paginated<Transaction>> {
  return useQuery({
    queryKey: ["transactions", "me", params],
    queryFn: () => listMyTransactions(params),
    staleTime: 30_000,
  });
}

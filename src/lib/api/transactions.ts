import type {
  AdminTransaction,
  Paginated,
  Transaction,
  TransactionStatus,
  TransactionType,
} from "@/types";

import { apiClient } from "./client";

export type TransactionSortKey = "createdAt" | "amount";
export type SortDir = "asc" | "desc";

// Server-side list params shared by the agent and admin endpoints. Anything
// missing is treated as "no filter". Status is sent as a comma-joined list
// so we don't have to think about how axios serialises arrays; the mock
// (and the future real backend) splits on the comma.
export interface ListTransactionsParams {
  page?: number;
  pageSize?: number;
  // ISO timestamps. Inclusive on both ends.
  from?: string;
  to?: string;
  status?: TransactionStatus[];
  // Free-text search. Matches against reference number or customer phone.
  search?: string;
  sortBy?: TransactionSortKey;
  sortDir?: SortDir;
}

// Kept as an alias of ListTransactionsParams so the agent-scoped service has
// the same shape as the admin one. Existing callers that imported the old
// name still work.
export type ListMyTransactionsParams = ListTransactionsParams;

function toQuery(params: ListTransactionsParams): Record<string, string | number | undefined> {
  return {
    page: params.page,
    pageSize: params.pageSize,
    from: params.from,
    to: params.to,
    // Join into a single string — see comment above.
    status: params.status?.length ? params.status.join(",") : undefined,
    search: params.search,
    sortBy: params.sortBy,
    sortDir: params.sortDir,
  };
}

export async function listMyTransactions(
  params: ListMyTransactionsParams = {},
): Promise<Paginated<Transaction>> {
  const { data } = await apiClient.get<Paginated<Transaction>>(
    "/transactions",
    { params: toQuery(params) },
  );
  return data;
}

export async function getTransactionById(id: string): Promise<Transaction> {
  const { data } = await apiClient.get<Transaction>(`/transactions/${id}`);
  return data;
}

export interface CreateDepositInput {
  customerPhone: string;
  // Amount in minor units (bututs). The field name mirrors the wire format
  // so there's no rename when serialising.
  amountMinor: number;
  countryCode?: string;
  type?: TransactionType;
}

export async function createDeposit(
  input: CreateDepositInput,
): Promise<Transaction> {
  const { data } = await apiClient.post<Transaction>(
    "/transactions/deposits",
    input,
  );
  return data;
}

export interface ListAllTransactionsParams extends ListTransactionsParams {
  agentId?: string;
}

export async function listAllTransactions(
  params: ListAllTransactionsParams = {},
): Promise<Paginated<AdminTransaction>> {
  const { data } = await apiClient.get<Paginated<AdminTransaction>>(
    "/admin/transactions",
    {
      params: {
        ...toQuery(params),
        agentId: params.agentId,
      },
    },
  );
  return data;
}

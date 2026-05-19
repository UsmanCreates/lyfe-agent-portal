import type { CustomerLookup } from "@/types";

import { apiClient } from "./client";

export async function lookupCustomer(phone: string): Promise<CustomerLookup> {
  const { data } = await apiClient.get<CustomerLookup>("/customers/lookup", {
    params: { phone },
  });
  return data;
}

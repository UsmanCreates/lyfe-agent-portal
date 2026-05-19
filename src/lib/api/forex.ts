import type { ForexRates } from "@/types";

import { apiClient } from "./client";

export async function getRates(): Promise<ForexRates> {
  const { data } = await apiClient.get<ForexRates>("/forex/rates");
  return data;
}

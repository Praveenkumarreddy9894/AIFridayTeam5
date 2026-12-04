import { useQuery } from "@tanstack/react-query";
import { portfolioSchema, type Portfolio } from "@app/shared";
import { apiRequest } from "@/lib/apiClient";

export const PORTFOLIO_KEY = ["portfolio"] as const;

/** GET /api/portfolio → the signed-in customer's own holdings, read from the database. */
export async function fetchPortfolio(signal?: AbortSignal): Promise<Portfolio> {
  // Never trust the response shape blindly.
  return portfolioSchema.parse(await apiRequest("/api/portfolio", { signal }));
}

/** Cached per session; cleared on sign-out with the rest of the query cache. */
export function usePortfolio() {
  return useQuery({
    queryKey: PORTFOLIO_KEY,
    queryFn: ({ signal }) => fetchPortfolio(signal),
    staleTime: 60 * 1000,
  });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { AiResponse } from "../../types/career/writing";
import type { PortfolioPatch, PortfolioResponse, PortfolioView } from "../../types/career/portfolio";

export const portfolioKeys = {
  mine: ["portfolio", "mine"] as const,
  public: (slug: string) => ["portfolio", "public", slug] as const,
};

/** The signed-in user's portfolio (created as a draft from their profile on first load). */
export function usePortfolio() {
  return useQuery({ queryKey: portfolioKeys.mine, queryFn: () => api<PortfolioResponse>("/portfolio") });
}

function useSetMine() {
  const qc = useQueryClient();
  return (data: PortfolioResponse) => qc.setQueryData(portfolioKeys.mine, data);
}

export function useUpdatePortfolio() {
  const setMine = useSetMine();
  return useMutation({
    mutationFn: (patch: PortfolioPatch) => api<PortfolioResponse>("/portfolio", { method: "PATCH", body: patch }),
    onSuccess: setMine,
  });
}

export function useSetPortfolioPublished() {
  const setMine = useSetMine();
  return useMutation({
    mutationFn: (published: boolean) => api<PortfolioResponse>(published ? "/portfolio/publish" : "/portfolio/unpublish", { method: "POST" }),
    onSuccess: setMine,
  });
}

export function useGeneratePortfolioAbout() {
  return useMutation({
    mutationFn: () => api<AiResponse<{ headline: string; about: string }>>("/portfolio/generate-about", { method: "POST" }),
  });
}

/** A published portfolio, no login needed. 404 → error with status 404. */
export function usePublicPortfolio(slug: string) {
  return useQuery({
    queryKey: portfolioKeys.public(slug),
    queryFn: async () => (await api<{ portfolio: PortfolioView }>(`/public/portfolio/${encodeURIComponent(slug)}`)).portfolio,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

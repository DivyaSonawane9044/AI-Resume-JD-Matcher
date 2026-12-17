import { useMutation } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type {
  AiResponse,
  CoverLetterInput,
  CoverLetterResult,
  LinkedinInput,
  LinkedinResult,
  OfferComparison,
  OfferInput,
} from "../../types/career/writing";

/** AI writing tools. Mutations, not queries: each call is a fresh generation the user asked for. */
export function useCoverLetter() {
  return useMutation({
    mutationFn: (input: CoverLetterInput) => api<AiResponse<CoverLetterResult>>("/career/cover-letter", { method: "POST", body: input }),
  });
}

export function useLinkedinOptimiser() {
  return useMutation({
    mutationFn: (input: LinkedinInput) => api<AiResponse<LinkedinResult>>("/career/linkedin", { method: "POST", body: input }),
  });
}

export function useCompareOffers() {
  return useMutation({
    mutationFn: (offers: OfferInput[]) => api<AiResponse<OfferComparison>>("/career/offers/compare", { method: "POST", body: { offers } }),
  });
}

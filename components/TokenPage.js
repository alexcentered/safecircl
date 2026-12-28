"use client";

import { useParams, useSearchParams } from "next/navigation";

/** Resolve a path token or a `?token=` query used by the GitHub Pages 404 fallback. */
export function useResolvedToken(fallbackToken = "") {
  const params = useParams();
  const search = useSearchParams();
  const fromQuery = search.get("token");
  const fromParams = params?.token || fallbackToken;
  if (fromQuery) return fromQuery;
  if (fromParams && fromParams !== "-") return String(fromParams);
  return "";
}

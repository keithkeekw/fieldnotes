import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useUpdateCheck() {
  return useQuery({
    queryKey: ["updates"],
    queryFn: api.updates,
    staleTime: 6 * 60 * 60 * 1000,
    refetchInterval: 6 * 60 * 60 * 1000,
    retry: false,
  });
}

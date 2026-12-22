import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { operationsColors } from "@/lib/tokens";
import { publicSystemService } from "@/services/public.service";
import type { SystemStatusData } from "@/types";

export function useSystemStatus() {
  return useQuery<SystemStatusData>({
    queryKey: ["system-status"],
    queryFn: () => publicSystemService.getStatus(),
    staleTime: 1000 * 60,
    refetchInterval: 1000 * 60,
    retry: false,
  });
}

/** Never shows an old state as the current one: a failed request reads as unknown. */
export function useSystemStatusLabel(): { label: string; color: string } {
  const { t } = useTranslation();
  const { data, isError } = useSystemStatus();
  if (isError) return { label: t("system.unknown"), color: "#94a3b8" };
  if (!data) return { label: t("system.checking"), color: "#94a3b8" };
  return { label: t(`system.short.${data.status}`), color: operationsColors[data.status].dot };
}

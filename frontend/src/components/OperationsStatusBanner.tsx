import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { operationsColors } from "@/lib/tokens";
import type { SystemStatusData } from "@/types";

interface Props {
  data: SystemStatusData | undefined;
  isError: boolean;
  onRetry: () => unknown;
}

export function OperationsStatusBanner({ data, isError, onRetry }: Props) {
  const { t } = useTranslation();

  if (isError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 px-4 py-1.5 rounded-lg border border-border bg-muted mb-4 text-sm text-muted-foreground"
      >
        {t("errors.loadTitle")}
        <Button variant="ghost" size="sm" onClick={() => void onRetry()}>
          {t("errors.retry")}
        </Button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="h-10 rounded-lg bg-muted animate-pulse mb-4" />
    );
  }

  const cfg = operationsColors[data.status];

  return (
    <div
      className="flex items-center justify-between px-4 py-2.5 rounded-lg border mb-4 text-sm"
      style={{ background: cfg.bg, borderColor: cfg.border }}
    >
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span
            className="absolute inline-flex h-full w-full rounded-full animate-ping opacity-60"
            style={{ background: cfg.dot }}
          />
          <span
            className="relative inline-flex h-2.5 w-2.5 rounded-full"
            style={{
              background: cfg.dot,
              boxShadow: `0 0 6px ${cfg.glow}`,
            }}
          />
        </span>
        <span className="font-semibold" style={{ color: cfg.text }}>
          {t(`system.label.${data.status}`)}
        </span>
        <span className="text-muted-foreground text-xs hidden sm:inline">
          — {t(`system.detail.${data.status}`)}
        </span>
      </div>

      <div className="flex items-center gap-4 font-mono text-[10.5px] text-muted-foreground tracking-wide">
        {data.openIncidents > 0 && (
          <span>
            <span className="text-[#ef4444] font-semibold">{data.openIncidents}</span>{" "}
            {t("system.incidents", { count: data.openIncidents })}
          </span>
        )}
        {data.maintenanceStations > 0 && (
          <span>
            <span className="text-[#f59e0b] font-semibold">
              {data.maintenanceStations}
            </span>{" "}
            {t("system.maintenance")}
          </span>
        )}
        {data.cancelledSchedules > 0 && (
          <span>
            <span className="text-[#ef4444] font-semibold">
              {data.cancelledSchedules}
            </span>{" "}
            {t("system.cancelled")}
          </span>
        )}
        {data.maintenanceStations === 0 && data.cancelledSchedules === 0 && (
          <span className="text-[#22c55e]">
            {t("system.stationsActive", { count: data.totalStations })}
          </span>
        )}
      </div>
    </div>
  );
}

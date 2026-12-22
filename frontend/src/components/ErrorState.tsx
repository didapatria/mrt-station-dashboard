import { CloudOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@/components/EmptyState";

/** For a query that has no data to show: `isLoadingError` and `refetch` of TanStack Query. */
export function ErrorState({ onRetry }: { onRetry: () => unknown }) {
  const { t } = useTranslation();
  return (
    <div role="alert">
      <EmptyState
        icon={CloudOff}
        title={t("errors.loadTitle")}
        description={t("errors.loadDescription")}
        action={{ label: t("errors.retry"), onClick: () => void onRetry() }}
      />
    </div>
  );
}

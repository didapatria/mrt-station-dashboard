import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export function Disclaimer({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <p className={cn("border-t bg-background px-4 py-2 text-center text-xs text-foreground", className)}>
      {t("common.disclaimer")}
    </p>
  );
}

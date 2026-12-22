import { useTranslation } from "react-i18next";
import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  const { t } = useTranslation();
  return (
    <SonnerToaster
      containerAriaLabel={t("settings.notifications")}
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        duration: 3000,
      }}
    />
  );
}

import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useTranslation } from "react-i18next";
import { useAccessOptions } from "@/hooks/use-auth";
import { useThemeStore } from "@/store/theme.store";

/** Nothing, and no script from Google, when the server has no client ID. */
export function GoogleSignIn({ onCredential }: { onCredential: (credential: string) => void }) {
  const { t, i18n } = useTranslation();
  const { theme } = useThemeStore();
  const clientId = useAccessOptions().data?.googleClientId;
  if (!clientId) return null;

  return (
    <GoogleOAuthProvider clientId={clientId} locale={i18n.language}>
      <div className="flex items-center gap-3 my-7">
        <div className="auth-divider-line" />
        <span className="auth-divider-label">
          {t("auth.orContinueWith").toUpperCase()}
        </span>
        <div className="auth-divider-line" />
      </div>

      <div className="flex justify-center mb-6">
        <GoogleLogin
          onSuccess={({ credential }) => credential && onCredential(credential)}
          onError={() => {}}
          size="large"
          theme={theme === "dark" ? "filled_black" : "outline"}
          text="continue_with"
        />
      </div>
    </GoogleOAuthProvider>
  );
}

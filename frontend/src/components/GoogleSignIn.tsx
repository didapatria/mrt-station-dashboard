import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useTranslation } from "react-i18next";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** Nothing, and no script from Google, when the build has no client ID. */
export function GoogleSignIn({ onCredential }: { onCredential: (credential: string) => void }) {
  const { t } = useTranslation();
  if (!clientId) return null;

  return (
    <GoogleOAuthProvider clientId={clientId}>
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
          width="100%"
          text="continue_with"
        />
      </div>
    </GoogleOAuthProvider>
  );
}

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { GoogleSignIn } from "@/components/GoogleSignIn";
import { useAccessOptions, useDemoLogin, useLogin, useGoogleLogin } from "@/hooks/use-auth";
import { Eye, EyeOff, Train } from "lucide-react";

const loginSchema = (t: TFunction) => z.object({
  email: z.string().email(t("validation.email")),
  password: z.string().min(1, t("validation.passwordRequired")),
});

type LoginFormData = z.infer<ReturnType<typeof loginSchema>>;

export default function LoginPage() {
  const { t } = useTranslation();
  const loginMutation = useLogin();
  const googleLoginMutation = useGoogleLogin();
  const demoLoginMutation = useDemoLogin();
  const { data: access } = useAccessOptions();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema(t)),
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      await loginMutation.mutateAsync({
        email: data.email,
        password: data.password,
      });
      navigate("/dashboard");
    } catch {
      /* handled by mutation */
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    try {
      await googleLoginMutation.mutateAsync(credential);
      navigate("/dashboard");
    } catch {
      /* handled by mutation */
    }
  };

  type ApiError = { response?: { data?: { error?: string } } };
  const errorMessage = loginMutation.error
    ? (loginMutation.error as ApiError)?.response?.data?.error ||
      loginMutation.error.message
    : null;
  const googleError = googleLoginMutation.error
    ? (googleLoginMutation.error as ApiError)?.response?.data?.error ||
      googleLoginMutation.error.message
    : null;

  return (
    <>
      {/* Mobile header */}
      <div className="lg:hidden flex items-center gap-2.5 mb-10">
        <div className="auth-mobile-logo">
          <Train className="w-3.5 h-3.5 text-white" />
        </div>
        <span className="auth-brand-name">STATION DEMO</span>
      </div>

      {/* Heading */}
      <div className="mb-10">
        <div className="auth-heading">{t("auth.signIn")}</div>
        <p className="auth-subheading">
          {t("auth.enterSystem")}
        </p>
      </div>

      {/* Error banners */}
      {errorMessage && (
        <div
          className="auth-error-banner mb-6"
          onClick={() => loginMutation.reset()}
        >
          {errorMessage}
        </div>
      )}
      {googleError && (
        <div
          className="auth-error-banner mb-6"
          onClick={() => googleLoginMutation.reset()}
        >
          {googleError}
        </div>
      )}

      {access?.demo && (
        <div className="mb-9">
          <button
            type="button"
            disabled={demoLoginMutation.isPending}
            onClick={() => demoLoginMutation.mutate(undefined, { onSuccess: () => navigate("/dashboard") })}
            className="auth-submit-btn"
          >
            {t("auth.openDemo")}
          </button>
          <p className="mt-3 text-center text-sm text-muted-foreground" role={demoLoginMutation.isError ? "alert" : undefined}>
            {demoLoginMutation.isError ? t("auth.demoError") : t("auth.demoHint")}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Email */}
        <div className="mb-7">
          <label className="auth-label" htmlFor="email">
            {t("auth.email")}
          </label>
          <input
            id="email"
            type="email"
            placeholder="admin@example.com"
            className="auth-input"
            {...register("email")}
          />
          {errors.email && (
            <p className="auth-field-error">{errors.email.message}</p>
          )}
        </div>

        {/* Password */}
        <div className="mb-9">
          <label className="auth-label" htmlFor="password">
            {t("auth.password")}
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••••"
              className="auth-input pr-10.5"
              {...register("password")}
            />
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword(!showPassword)}
              className="auth-eye-btn"
            >
              {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          {errors.password && (
            <p className="auth-field-error">{errors.password.message}</p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loginMutation.isPending}
          className="auth-submit-btn"
        >
          {loginMutation.isPending ? t("auth.authenticating") : t("auth.accessSystem")}
        </button>
      </form>

      <GoogleSignIn onCredential={handleGoogleCredential} />

      {access?.registration && (
        <p className="auth-footer-text">
          {t("auth.noAccount")}{" "}
          <Link to="/register" className="auth-link">
            {t("auth.signUp")}
          </Link>
        </p>
      )}
    </>
  );
}

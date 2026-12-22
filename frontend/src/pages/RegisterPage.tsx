import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { GoogleSignIn } from "@/components/GoogleSignIn";
import { useAccessOptions, useRegister, useGoogleLogin } from "@/hooks/use-auth";
import { Eye, EyeOff, Train } from "lucide-react";

const registerSchema = (t: TFunction) => z
  .object({
    name: z.string().min(2, t("validation.name")),
    email: z.string().email(t("validation.email")),
    password: z.string().min(12, t("validation.passwordLength")),
    confirmPassword: z.string().min(1, t("validation.passwordConfirm")),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: t("validation.passwordMatch"),
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<ReturnType<typeof registerSchema>>;

export default function RegisterPage() {
  const { t } = useTranslation();
  const registerMutation = useRegister();
  const googleLoginMutation = useGoogleLogin();
  const { data: access } = useAccessOptions();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema(t)),
  });

  const onSubmit = async (data: RegisterFormData) => {
    try {
      await registerMutation.mutateAsync({
        name: data.name,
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

  const err = registerMutation.error as {
    response?: { data?: { error?: string } };
  } | null;
  const errorMessage =
    err?.response?.data?.error || registerMutation.error?.message || null;

  type ApiError = { response?: { data?: { error?: string } } };
  const googleError = googleLoginMutation.error
    ? (googleLoginMutation.error as ApiError)?.response?.data?.error ||
      googleLoginMutation.error.message
    : null;

  if (access && !access.registration) return <Navigate to="/login" replace />;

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
      <div className="mb-9">
        <div className="auth-heading">{t("auth.signUp")}</div>
        <p className="auth-subheading">{t("auth.registerDescription")}</p>
      </div>

      {/* Error banners */}
      {errorMessage && (
        <div
          className="auth-error-banner mb-5"
          onClick={() => registerMutation.reset()}
        >
          {errorMessage}
        </div>
      )}
      {googleError && (
        <div
          className="auth-error-banner mb-5"
          onClick={() => googleLoginMutation.reset()}
        >
          {googleError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Name */}
        <div className="mb-6">
          <label className="auth-label" htmlFor="name">
            {t("auth.name")}
          </label>
          <input
            id="name"
            placeholder={t("auth.namePlaceholder")}
            className="auth-input"
            {...register("name")}
          />
          {errors.name && (
            <p className="auth-field-error">{errors.name.message}</p>
          )}
        </div>

        {/* Email */}
        <div className="mb-6">
          <label className="auth-label" htmlFor="email">
            {t("auth.email")}
          </label>
          <input
            id="email"
            type="email"
            placeholder="your@email.com"
            className="auth-input"
            {...register("email")}
          />
          {errors.email && (
            <p className="auth-field-error">{errors.email.message}</p>
          )}
        </div>

        {/* Password */}
        <div className="mb-6">
          <label className="auth-label" htmlFor="password">
            {t("auth.password")}
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder={t("auth.passwordPlaceholder")}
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

        {/* Confirm password */}
        <div className="mb-9">
          <label className="auth-label" htmlFor="confirmPassword">
            {t("auth.confirmPassword")}
          </label>
          <input
            id="confirmPassword"
            type="password"
            placeholder={t("auth.confirmPlaceholder")}
            className="auth-input"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p className="auth-field-error">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={registerMutation.isPending}
          className="auth-submit-btn"
        >
          {registerMutation.isPending
            ? t("auth.creatingAccount")
            : t("auth.createAccount")}
        </button>
      </form>

      <GoogleSignIn onCredential={handleGoogleCredential} />

      <p className="auth-footer-text">
        {t("auth.hasAccount")}{" "}
        <Link to="/login" className="auth-link">
          {t("auth.signIn")}
        </Link>
      </p>
    </>
  );
}

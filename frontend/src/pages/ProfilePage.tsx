import { useState, useRef } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  Shield,
  Calendar,
  Lock,
  Eye,
  EyeOff,
  Globe,
  Palette,
  Bell,
  Monitor,
  Camera,
  Loader2,
} from "lucide-react";
import { isAxiosError } from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/store/auth.store";
import { useThemeStore } from "@/store/theme.store";
import { usePermission } from "@/hooks/use-permission";
import { useMyPermissions } from "@/hooks/use-permissions";
import { authService } from "@/services/auth.service";
import { useUpdateAvatar, useUpdateName } from "@/hooks/use-auth";
import { shrinkPhoto } from "@/lib/avatar";
import { usePageMeta } from "@/hooks/use-page-meta";
import { ErrorState } from "@/components/ErrorState";
import { dateLocale } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";

const passwordSchema = (t: TFunction) => z
  .object({
    currentPassword: z.string().min(1, t("validation.currentPassword")),
    newPassword: z.string().min(12, t("validation.passwordLength")),
    confirmPassword: z.string().min(1, t("validation.passwordConfirm")),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: t("validation.passwordMatch"),
    path: ["confirmPassword"],
  });

type PasswordFormData = z.infer<ReturnType<typeof passwordSchema>>;

const nameSchema = z.object({ name: z.string().trim().min(2).max(100) });

const serverError = (error: unknown): string | undefined =>
  isAxiosError(error) ? error.response?.data?.error : undefined;

function NameForm({ name }: { name: string }) {
  const { t } = useTranslation();
  const updateName = useUpdateName();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(nameSchema), values: { name } });

  const onSubmit = handleSubmit((data) =>
    updateName.mutate(data.name, {
      onSuccess: () => toast.success(t("profile.nameSaved")),
      onError: (error) =>
        toast.error(serverError(error) || t("profile.nameFailed")),
    }),
  );

  return (
    <form onSubmit={onSubmit} className="py-2 border-b border-border">
      <div className="flex items-center gap-3">
        <div className="ops-icon-box">
          <User size={15} className="text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <Label htmlFor="fullName" className="ops-mono-label">
            {t("auth.name")}
          </Label>
          <div className="flex gap-2 mt-1">
            <Input
              id="fullName"
              autoComplete="name"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "fullName-error" : undefined}
              {...register("name")}
            />
            <Button
              type="submit"
              size="sm"
              className="ops-btn-mono h-9"
              disabled={!isDirty || updateName.isPending}
            >
              {updateName.isPending ? t("profile.saving") : t("profile.save")}
            </Button>
          </div>
          {errors.name && (
            <p id="fullName-error" role="alert" className="ops-form-error">
              {t("profile.nameLength")}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("nav.profile"), path: "/profile" });
  const { user } = useAuthStore();
  const { theme } = useThemeStore();
  const isDark = theme === "dark";
  const { permissions } = usePermission();
  const { data: loadedPermissions, isLoadingError, refetch } = useMyPermissions();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const updateAvatarMutation = useUpdateAvatar();

  const handleAvatarChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    let photo: string;
    try {
      photo = await shrinkPhoto(file);
    } catch {
      toast.error(t("profile.photoUnreadable"));
      return;
    } finally {
      // Otherwise the same file cannot be chosen again.
      input.value = "";
    }
    updateAvatarMutation.mutate(photo, {
      onSuccess: () => toast.success(t("profile.photoSaved")),
      onError: (error) =>
        toast.error(
          isAxiosError(error) && error.response?.status === 413
            ? t("profile.photoTooLarge")
            : serverError(error) || t("profile.photoFailed"),
        ),
    });
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema(t)),
  });

  if (!user) return null;

  const onPasswordChange = async (data: PasswordFormData) => {
    setIsSubmitting(true);
    try {
      await authService.changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      toast.success(t("profile.passwordChanged"));
      reset();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } };
      const msg = err?.response?.data?.error || t("profile.passwordFailed");
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const profileItems = [
    { icon: Mail, label: t("auth.email"), value: user.email },
    { icon: Shield, label: t("profile.role"), value: t(`role.${user.role}`).toUpperCase() },
    {
      icon: Calendar,
      label: t("profile.memberSince"),
      value: new Date(user.createdAt).toLocaleDateString(
        dateLocale(),
        { year: "numeric", month: "long", day: "numeric" },
      ),
    },
  ];

  const preferencesItems = [
    {
      icon: Globe,
      label: t("profile.language"),
      value: i18n.language === "id" ? "Indonesia" : "English",
    },
    {
      icon: Palette,
      label: t("settings.theme"),
      value: theme === "dark" ? t("settings.dark") : t("settings.light"),
    },
    {
      icon: Monitor,
      label: t("profile.platform"),
      value: navigator.userAgent.includes("Mac") ? "macOS" : t("profile.desktop"),
    },
    { icon: Bell, label: t("settings.notifications"), value: t("profile.realtime") },
  ];

  const frontendStack = [
    "React 19",
    "TypeScript",
    "Vite 8",
    "TanStack Query",
    "Zustand",
    "Tailwind CSS 4",
    "Shadcn UI",
    "React Hook Form",
    "Zod",
    "Framer Motion",
    "React Router v7",
    "Axios",
    "Recharts",
    "Leaflet",
    "react-i18next",
    "jsPDF",
    "react-joyride",
    "Sonner",
    "Google OAuth",
  ];
  const backendStack = [
    "Node.js",
    "Express.js 5",
    "TypeScript",
    "Prisma ORM",
    "PostgreSQL",
    "JWT",
    "bcryptjs",
    "Zod",
    "Swagger/OpenAPI",
    "SSE",
    "Rate Limiting",
    "Helmet",
    "Morgan",
  ];
  const infraStack = [
    "Docker",
    "docker-compose",
    "GHCR",
    "GitHub Actions",
    "PWA",
    "Playwright",
  ];
  const testingStack = [
    "Vitest",
    "React Testing Library",
    "Supertest",
    "Playwright",
  ];

  return (
    <div>
      <PageHeader
        title={t("profile.title")}
        subtitle={`${t(`role.${user.role}`).toUpperCase()} · ${t("profile.subtitle")}`}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div
          className="grid gap-6"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          }}
        >
          {/* Left Column */}
          <div className="flex flex-col gap-6">
            {/* Profile Info card with avatar gradient treatment */}
            <div
              className="ops-card"
              style={{
                background: isDark
                  ? "linear-gradient(135deg, rgba(28,148,156,0.06) 0%, rgba(28,148,156,0.02) 100%)"
                  : "linear-gradient(135deg, rgba(28,148,156,0.04) 0%, transparent 100%)",
              }}
            >
              <div className="ops-accent-line" />
              <div>
                <div
                  className="ops-card-header p-[20px_24px_16px]"
                  style={{
                    background: isDark
                      ? "linear-gradient(135deg, rgba(28,148,156,0.06) 0%, rgba(28,148,156,0.02) 100%)"
                      : "linear-gradient(135deg, rgba(28,148,156,0.04) 0%, transparent 100%)",
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="relative shrink-0">
                      <Avatar className="h-16 w-16">
                        <AvatarImage
                          src={
                            user.avatarUrl ||
                            `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(user.name)}`
                          }
                          alt={user.name}
                        />
                        <AvatarFallback className="bg-primary text-primary-foreground text-2xl font-bold">
                          {user.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={updateAvatarMutation.isPending}
                        className="ops-avatar-btn"
                        aria-label={t("profile.changePhoto")}
                      >
                        {updateAvatarMutation.isPending ? (
                          <Loader2
                            size={10}
                            className="text-white animate-spin"
                          />
                        ) : (
                          <Camera size={10} className="text-white" />
                        )}
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarChange}
                      />
                    </div>
                    <div>
                      <div className="font-display text-[28px] tracking-[0.03em] leading-[1.1] text-foreground">
                        {user.name}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge
                          variant={
                            user.role === "ADMIN" ? "default" : "secondary"
                          }
                        >
                          {t(`role.${user.role}`).toUpperCase()}
                        </Badge>
                        <span className="ops-mono-data">{user.email}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-[16px_24px_20px]">
                  <NameForm name={user.name} />
                  {profileItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-3 py-2 border-b border-border"
                      >
                        <div className="ops-icon-box">
                          <Icon size={15} className="text-muted-foreground" />
                        </div>
                        <div>
                          <div className="ops-mono-label">{item.label}</div>
                          <div className="ops-row-value">{item.value}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Preferences */}
            <div className="ops-card">
              <div className="ops-accent-line" />
              <div className="ops-card-header">
                <div className="ops-card-title">{t("profile.preferences")}</div>
                <div className="ops-card-subtitle">
                  {t("profile.preferencesHint")}
                </div>
              </div>
              <div className="py-2">
                {preferencesItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center justify-between py-2.5 px-6 border-b border-border"
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon size={14} className="text-muted-foreground" />
                        <span className="ops-station-ref">{item.label}</span>
                      </div>
                      <Badge variant="outline">{item.value}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Permissions */}
            <div className="ops-card">
              <div className="ops-accent-line" />
              <div className="ops-card-header">
                <div className="ops-card-title flex items-center gap-2">
                  <Shield size={15} />
                  {t("profile.permissions")}
                </div>
                <div className="ops-card-subtitle">
                  {permissions.length > 0 &&
                    t("profile.permissionCount", { count: permissions.length })}
                </div>
              </div>
              <div className="p-[16px_24px_20px]">
                <div className="flex flex-wrap gap-1.5">
                  {permissions.map((perm) => (
                    <span key={perm} className="ops-chip text-[9px]">
                      {perm}
                    </span>
                  ))}
                  {permissions.length === 0 && !isLoadingError && (
                    <span className="ops-mono-data">
                      {loadedPermissions
                        ? t("profile.noPermissions")
                        : t("profile.permissionsLoading")}
                    </span>
                  )}
                </div>
                {permissions.length === 0 && isLoadingError && (
                  <ErrorState onRetry={refetch} />
                )}
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-6">
            {/* Change Password */}
            <div className="ops-card">
              <div className="ops-accent-line" />
              <div className="ops-card-header">
                <div className="ops-card-title flex items-center gap-2">
                  <Lock size={15} />
                  {t("profile.changePassword").toUpperCase()}
                </div>
                <div className="ops-card-subtitle">
                  {t("profile.updatePassword")}
                </div>
              </div>
              <div className="p-[20px_24px]">
                <form
                  onSubmit={handleSubmit(onPasswordChange)}
                  className="flex flex-col gap-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="currentPassword" className="ops-form-label">
                      {t("profile.currentPassword")}
                    </Label>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        type={showCurrent ? "text" : "password"}
                        {...register("currentPassword")}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full w-10"
                        tabIndex={-1}
                        onClick={() => setShowCurrent(!showCurrent)}
                      >
                        {showCurrent ? <EyeOff size={14} /> : <Eye size={14} />}
                      </Button>
                    </div>
                    {errors.currentPassword && (
                      <p className="ops-form-error">
                        {errors.currentPassword.message}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="newPassword" className="ops-form-label">
                      {t("profile.newPassword")}
                    </Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showNew ? "text" : "password"}
                        {...register("newPassword")}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full w-10"
                        tabIndex={-1}
                        onClick={() => setShowNew(!showNew)}
                      >
                        {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                      </Button>
                    </div>
                    {errors.newPassword && (
                      <p className="ops-form-error">
                        {errors.newPassword.message}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="confirmPassword" className="ops-form-label">
                      {t("profile.confirmPassword")}
                    </Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      {...register("confirmPassword")}
                    />
                    {errors.confirmPassword && (
                      <p className="ops-form-error">
                        {errors.confirmPassword.message}
                      </p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    size="sm"
                    className="ops-btn-mono"
                  >
                    {isSubmitting
                      ? t("profile.changing")
                      : t("profile.changePassword")}
                  </Button>
                </form>
              </div>
            </div>

            {/* Tech Stack */}
            <div className="ops-card">
              <div className="ops-accent-line" />
              <div className="ops-card-header">
                <div
                  className="ops-card-title flex items-center gap-2"
                >
                  {t("profile.techStack").toUpperCase()}
                </div>
                <div className="ops-card-subtitle">
                  {t("profile.technologies", {
                    count:
                      frontendStack.length +
                      backendStack.length +
                      infraStack.length +
                      testingStack.length,
                  })}
                </div>
              </div>
              <div className="p-[16px_24px_20px]">
                <Tabs defaultValue="frontend">
                  <TabsList className="w-full mb-4 font-mono">
                    <TabsTrigger
                      value="frontend"
                      className="flex-1 font-mono text-[10px]"
                    >
                      Frontend
                    </TabsTrigger>
                    <TabsTrigger
                      value="backend"
                      className="flex-1 font-mono text-[10px]"
                    >
                      Backend
                    </TabsTrigger>
                    <TabsTrigger
                      value="infra"
                      className="flex-1 font-mono text-[10px]"
                    >
                      Infra
                    </TabsTrigger>
                    <TabsTrigger
                      value="testing"
                      className="flex-1 font-mono text-[10px]"
                    >
                      {t("profile.testing")}
                    </TabsTrigger>
                  </TabsList>
                  {[
                    { value: "frontend", stack: frontendStack },
                    { value: "backend", stack: backendStack },
                    { value: "infra", stack: infraStack },
                    { value: "testing", stack: testingStack },
                  ].map(({ value, stack }) => (
                    <TabsContent key={value} value={value}>
                      <div className="flex flex-wrap gap-1.5">
                        {stack.map((tech) => (
                          <span key={tech} className="ops-chip" title={tech}>
                            {tech}
                          </span>
                        ))}
                      </div>
                    </TabsContent>
                  ))}
                </Tabs>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

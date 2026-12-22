import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Globe, Palette, Bell, Monitor } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useThemeStore } from "@/store/theme.store";
import { usePageMeta } from "@/hooks/use-page-meta";
import { PageHeader } from "@/components/PageHeader";
import { OpsCard } from "@/components/OpsCard";

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("nav.settings"), path: "/settings" });
  const { theme, toggleTheme } = useThemeStore();

  const changeLanguage = (lang: string) => {
    i18n.changeLanguage(lang);
    localStorage.setItem("language", lang);
  };

  return (
    <div>
      <PageHeader
        title={t("nav.settings")}
        subtitle={t("settings.subtitle")}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="settings-grid"
      >
        {/* Language */}
        <OpsCard
          title={t("profile.language")}
          subtitle={t("settings.languageHint")}
          icon={<Globe size={15} />}
        >
          <div className="ops-setting-row">
            <span className="ops-mono-label">{t("settings.activeLanguage")}</span>
            <Select value={i18n.language} onValueChange={changeLanguage}>
              <SelectTrigger className="w-40 font-mono text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">
                  <span className="font-mono text-[11px]">English</span>
                </SelectItem>
                <SelectItem value="id">
                  <span className="font-mono text-[11px]">Indonesia</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </OpsCard>

        {/* Appearance */}
        <OpsCard
          title={t("settings.appearance")}
          subtitle={t("settings.appearanceHint")}
          icon={<Palette size={15} />}
        >
          <div className="ops-setting-row">
            <span className="ops-mono-label">{t("settings.theme")}</span>
            <Select value={theme} onValueChange={() => toggleTheme()}>
              <SelectTrigger className="w-40 font-mono text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">
                  <span className="font-mono text-[11px]">{t("settings.light")}</span>
                </SelectItem>
                <SelectItem value="dark">
                  <span className="font-mono text-[11px]">{t("settings.dark")}</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </OpsCard>

        {/* Notifications */}
        <OpsCard
          title={t("settings.notifications")}
          subtitle={t("settings.notificationsHint")}
          icon={<Bell size={15} />}
        >
          <div className="ops-setting-row">
            <div>
              <div className="ops-mono-label">{t("settings.realtime")}</div>
              <div className="text-muted-foreground font-['Sora',sans-serif] text-[11px] mt-0.5">
                {t("settings.realtimeHint")}
              </div>
            </div>
            <span className="ops-status-active">{t("settings.enabled")}</span>
          </div>
        </OpsCard>

        {/* About */}
        <OpsCard
          title={t("settings.about")}
          subtitle={t("settings.aboutHint")}
          icon={<Monitor size={15} />}
        >
          <div>
            {[
              { key: t("settings.version"), value: "2.18.0" },
              { key: "FRONTEND", value: "React 19 + Vite 8 + Tailwind 4" },
              { key: "BACKEND", value: "Express.js 5 + TypeScript" },
              { key: t("settings.database"), value: "PostgreSQL + Prisma ORM" },
              { key: t("settings.auth"), value: "JWT + Google OAuth" },
              { key: t("settings.tests"), value: t("settings.testsValue") },
            ].map(({ key, value }) => (
              <div key={key} className="ops-data-row">
                <span className="ops-mono-label">{key}</span>
                <span className="ops-value-badge">{value}</span>
              </div>
            ))}
          </div>
        </OpsCard>
      </motion.div>
    </div>
  );
}

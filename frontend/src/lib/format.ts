import i18n from "@/i18n";

export const dateLocale = () => (i18n.language === "id" ? "id-ID" : "en-US");

export function timeAgo(date: Date | string, now = Date.now()): string {
  const seconds = Math.floor((now - new Date(date).getTime()) / 1000);
  if (seconds < 60) return i18n.t("time.justNow");
  if (seconds < 3600) return i18n.t("time.minutesAgo", { count: Math.floor(seconds / 60) });
  if (seconds < 86400) return i18n.t("time.hoursAgo", { count: Math.floor(seconds / 3600) });
  return i18n.t("time.daysAgo", { count: Math.floor(seconds / 86400) });
}

export type ActivityAction = "CREATE" | "UPDATE" | "DELETE";
export type ActivityEntity = "Station" | "Schedule" | "Incident" | "User";

export const activityMessage = (event: {
  action: ActivityAction;
  entity: ActivityEntity;
  user: { name: string };
}): string =>
  i18n.t(`activity.event.${event.action}`, {
    user: event.user.name,
    entity: i18n.t(`entity.${event.entity}`),
  });

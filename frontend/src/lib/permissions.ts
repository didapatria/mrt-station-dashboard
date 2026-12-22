import type { ParseKeys, TFunction } from "i18next";

export type Permission = string;

/** A permission the texts do not know yet shows its own name. */
export const permissionLabel = (t: TFunction, permission: Permission): string =>
  t(`permissionLabels.${permission}` as "permissionLabels.map.view", { defaultValue: permission });

export const PERMISSION_GROUPS: { labelKey: ParseKeys; permissions: Permission[] }[] = [
  { labelKey: "nav.dashboard", permissions: ["dashboard.view", "dashboard.export"] },
  {
    labelKey: "nav.stations",
    permissions: [
      "stations.view",
      "stations.create",
      "stations.edit",
      "stations.delete",
    ],
  },
  {
    labelKey: "nav.schedules",
    permissions: [
      "schedules.view",
      "schedules.create",
      "schedules.edit",
      "schedules.delete",
    ],
  },
  {
    labelKey: "nav.incidents",
    permissions: [
      "incidents.view",
      "incidents.create",
      "incidents.edit",
      "incidents.resolve",
      "incidents.delete",
    ],
  },
  {
    labelKey: "nav.users",
    permissions: ["users.view", "users.edit_role", "users.delete"],
  },
  { labelKey: "nav.activityLog", permissions: ["activity_logs.view"] },
  { labelKey: "nav.stationMap", permissions: ["map.view"] },
  { labelKey: "nav.settings", permissions: ["settings.view", "settings.edit"] },
];

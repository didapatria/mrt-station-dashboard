import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import {
  MapPin,
  Clock,
  TrainFront,
  AlertTriangle,
  Users,
  Download,
  BarChart3,
  TrendingUp,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStations } from "@/hooks/use-stations";
import { useSchedules } from "@/hooks/use-schedules";
import { useDashboardStats, useSchedulesByHour } from "@/hooks/use-dashboard";
import { useRealtimeNotifications } from "@/hooks/use-sse";
import { useSystemStatus } from "@/hooks/use-system-status";
import { dashboardService } from "@/services/dashboard.service";
import { useAuthStore } from "@/store/auth.store";
import { useThemeStore } from "@/store/theme.store";
import { timeAgo } from "@/lib/format";
import { usePageMeta } from "@/hooks/use-page-meta";
import { ErrorState } from "@/components/ErrorState";
import { OperationsStatusBanner } from "@/components/OperationsStatusBanner";

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};
const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

const ACCENT_COLORS = [
  "#1c949c",
  "#10b981",
  "#06b6d4",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
];

export default function DashboardPage() {
  const { t } = useTranslation();
  usePageMeta({ title: t("nav.dashboard"), path: "/dashboard" });
  const user = useAuthStore((s) => s.user);
  const { theme } = useThemeStore();
  const isDark = theme === "dark";
  const {
    data: stationsData,
    isLoading: stationsLoading,
    isLoadingError: stationsFailed,
    refetch: refetchStations,
  } = useStations({ limit: 100 });
  const {
    data: schedulesData,
    isLoading: schedulesLoading,
    isLoadingError: schedulesFailed,
    refetch: refetchSchedules,
  } = useSchedules({ limit: 10 });
  const {
    data: stats,
    isLoading: statsLoading,
    isLoadingError: statsFailed,
    refetch: refetchStats,
  } = useDashboardStats();
  const {
    data: hourlyData = [],
    isLoading: hourlyLoading,
    isLoadingError: hourlyFailed,
    refetch: refetchHourly,
  } = useSchedulesByHour();
  const { status: sseStatus, lastActivityAt } = useRealtimeNotifications();
  const {
    data: systemStatus,
    isError: systemStatusFailed,
    refetch: refetchSystemStatus,
  } = useSystemStatus();

  const stations = stationsData?.stations ?? [];
  const schedules = schedulesData?.schedules ?? [];

  const handleExportStations = async () => {
    try {
      await dashboardService.exportStationsCSV();
      toast.success(t("dashboard.stationsExported"));
    } catch {
      toast.error(t("dashboard.stationsExportFailed"));
    }
  };

  const handleExportSchedules = async () => {
    try {
      await dashboardService.exportSchedulesCSV();
      toast.success(t("dashboard.schedulesExported"));
    } catch {
      toast.error(t("dashboard.schedulesExportFailed"));
    }
  };

  const statCards = stats
    ? [
        {
          title: t("dashboard.totalStations"),
          value: stats.totalStations,
          icon: MapPin,
          accent: ACCENT_COLORS[0],
        },
        {
          title: t("dashboard.activeStations"),
          value: stats.activeStations,
          icon: TrainFront,
          accent: ACCENT_COLORS[1],
        },
        {
          title: t("dashboard.totalUsers"),
          value: stats.totalUsers,
          icon: Users,
          accent: ACCENT_COLORS[2],
        },
        {
          title: t("dashboard.activeSchedules"),
          value: stats.activeSchedules,
          icon: Clock,
          accent: ACCENT_COLORS[3],
        },
        {
          title: t("dashboard.delayedMaintenance"),
          value: stats.delayedSchedules + stats.maintenanceStations,
          icon: AlertTriangle,
          accent: ACCENT_COLORS[4],
        },
        {
          title: t("dashboard.totalSchedules"),
          value: stats.totalSchedules,
          icon: BarChart3,
          accent: ACCENT_COLORS[5],
        },
        {
          title: t("dashboard.openIncidents"),
          value: stats.openIncidents,
          icon: AlertTriangle,
          accent: stats.openIncidents > 0 ? "#ef4444" : ACCENT_COLORS[0],
        },
      ]
    : [];

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return t("dashboard.greeting.morning");
    if (h < 17) return t("dashboard.greeting.afternoon");
    return t("dashboard.greeting.evening");
  })();

  const firstName = user?.name?.split(" ")[0]?.toUpperCase() ?? "";

  const tooltipStyle = {
    background: isDark ? "#0f172a" : "#ffffff",
    border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"}`,
    borderRadius: 6,
    boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 11,
  };

  return (
    <div>
      {/* Pulse bar keyframe */}
      <style>{`
        @keyframes pulse-bar { 0%, 100% { opacity: 0.85; } 50% { opacity: 0.5; } }
      `}</style>

      {/* ── Welcome Banner ── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="mb-8 relative overflow-hidden rounded-xl min-h-40"
        style={{
          background: isDark
            ? "linear-gradient(125deg, #050d1a 0%, #091a35 55%, #0a1628 100%)"
            : "linear-gradient(125deg, #0f2057 0%, #086a71 55%, #0b7a82 100%)",
        }}
      >
        {/* Dot matrix background */}
        <div
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle,rgba(255,255,255,0.7)_1px,transparent_1px)] bg-size-[32px_32px]"
          style={{ opacity: isDark ? 0.08 : 0.12 }}
        />
        {/* Secondary pattern: diagonal lines */}
        <div
          className="absolute inset-0 pointer-events-none bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.5)_0px,rgba(255,255,255,0.5)_1px,transparent_1px,transparent_24px)]"
          style={{ opacity: isDark ? 0.03 : 0.04 }}
        />
        {/* Right glow */}
        <div
          className="absolute right-0 top-0 bottom-0 w-[40%] pointer-events-none"
          style={{
            background: isDark
              ? "radial-gradient(ellipse at right, rgba(28,148,156,0.14) 0%, transparent 70%)"
              : "radial-gradient(ellipse at right, rgba(255,255,255,0.18) 0%, transparent 70%)",
          }}
        />
        {/* Bottom edge line */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-[linear-gradient(90deg,rgba(28,148,156,0.6)_0%,rgba(28,148,156,0.1)_100%)]" />

        <div className="relative flex flex-row items-center justify-between px-8 py-7 gap-6">
          {/* Left: greeting */}
          <div className="flex-1 min-w-0">
            <div className="font-mono text-[9.5px] tracking-[0.2em] text-[rgba(186,230,253,0.65)] uppercase mb-2 flex items-center gap-2">
              <span
                className="inline-block w-1.5 h-1.5 rounded-full"
                style={
                  sseStatus === "connected"
                    ? { background: "#22c55e", boxShadow: "0 0 6px rgba(34,197,94,0.8)" }
                    : sseStatus === "reconnecting"
                      ? { background: "#f59e0b", boxShadow: "0 0 6px rgba(245,158,11,0.8)" }
                      : { background: "#6b7280" }
                }
              />
              {t("dashboard.operationsCenter")} ·{" "}
              {sseStatus === "connected"
                ? t("dashboard.live")
                : sseStatus === "reconnecting"
                  ? t("dashboard.reconnecting")
                  : t("dashboard.offline")}
              {lastActivityAt && (
                <span className="opacity-50 normal-case">
                  · {t("dashboard.updated", { time: timeAgo(lastActivityAt) })}
                </span>
              )}
            </div>
            <div className="font-display text-[clamp(28px,3.5vw,44px)] text-white leading-none tracking-[0.03em] mb-2">
              {greeting}, <span className="text-[#9adfe2]">{firstName}</span>
            </div>
            <p className="font-['Sora',sans-serif] text-[12.5px] text-[rgba(219,234,254,0.6)] leading-normal max-w-95">
              {t("dashboard.subtitle")}
            </p>
          </div>

          {/* Right: big inline stats */}
          {stats && (
            <div className="hidden sm:flex gap-0 shrink-0 self-stretch">
              {[
                {
                  n: stats.totalStations,
                  label: t("dashboard.totalStations"),
                  color: "#9adfe2",
                },
                {
                  n: stats.activeSchedules,
                  label: t("dashboard.activeSchedules"),
                  color: "white",
                },
              ].map(({ n, label, color }, i) => (
                <div
                  key={label}
                  className="flex flex-col justify-center text-right px-7"
                  style={{
                    borderLeft:
                      i > 0 ? "1px solid rgba(255,255,255,0.1)" : "none",
                  }}
                >
                  <div
                    className="font-display text-[52px] leading-none tracking-[0.02em]"
                    style={{ color }}
                  >
                    {n}
                  </div>
                  <div className="font-mono text-[8.5px] text-[rgba(186,230,253,0.5)] tracking-[0.14em] uppercase mt-0.75">
                    {label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      {/* ── Operations Status Banner ── */}
      <OperationsStatusBanner
        data={systemStatus}
        isError={systemStatusFailed}
        onRetry={refetchSystemStatus}
      />

      {/* ── Page header + export actions ── */}
      <div className="flex flex-row items-end justify-between gap-4 mb-8 flex-wrap">
        <div>
          <h2 className="font-display text-[28px] tracking-[0.03em] leading-none">
            {t("dashboard.title")}
          </h2>
          <p className="font-mono text-[10.5px] text-muted-foreground tracking-widest uppercase mt-1.25">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.25 h-1.25 rounded-full bg-[#22c55e] shadow-[0_0_6px_rgba(34,197,94,0.7)] shrink-0" />
              {t("common.line")} · {t("dashboard.realtimeOverview")}
            </span>
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {stats && (
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                const { exportDashboardPDF } = await import("@/lib/export-pdf");
                exportDashboardPDF(stats, stations, schedules);
              }}
              className="ops-btn-mono"
            >
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              PDF
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportStations}
            className="ops-btn-mono"
          >
            <Download className="h-3.5 w-3.5 mr-1.5" />
            {t("dashboard.exportStations")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportSchedules}
            className="ops-btn-mono"
          >
            <Download className="h-3.5 w-3.5 mr-1.5" />
            {t("dashboard.exportSchedules")}
          </Button>
        </div>
      </div>

      {/* ── Stat blocks ── */}
      {statsLoading ? (
        <div className="grid gap-px md:grid-cols-2 lg:grid-cols-3 mb-8">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton
              key={i}
              className="h-28 rounded-none first:rounded-tl-xl last:rounded-br-xl"
            />
          ))}
        </div>
      ) : statsFailed ? (
        <div className="ops-card mb-8">
          <ErrorState onRetry={refetchStats} />
        </div>
      ) : (
        <motion.div
          variants={stagger}
          initial="hidden"
          animate="show"
          className="grid gap-px md:grid-cols-2 lg:grid-cols-3 mb-8 bg-border rounded-xl overflow-hidden"
        >
          {statCards.map((stat, idx) => {
            const Icon = stat.icon;
            const isFirst = idx === 0;
            const isLast = idx === statCards.length - 1;
            return (
              <motion.div
                key={stat.title}
                data-testid="stat-card"
                variants={fadeUp}
                className="bg-card relative md:last:col-span-2 lg:last:col-span-3 p-[22px_24px] overflow-hidden cursor-default hover:bg-accent transition-[background] duration-150 ease-linear"
                style={{
                  borderRadius: isFirst
                    ? "11px 0 0 0"
                    : isLast
                      ? "0 0 11px 0"
                      : 0,
                }}
              >
                {/* Left accent bar with pulse animation */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-0.75 animate-[pulse-bar_3s_ease-in-out_infinite]"
                  style={{ background: stat.accent }}
                />
                {/* Ghost icon */}
                <Icon
                  className="absolute right-4 bottom-3 w-13 h-13"
                  style={{
                    opacity: isDark ? 0.05 : 0.07,
                    color: stat.accent,
                  }}
                />
                <div className="pl-3.5">
                  <p className="ops-table-head mb-1.5">{stat.title}</p>
                  <div className="flex items-center gap-2">
                    <p className="font-display text-[52px] leading-none tracking-[0.02em]">
                      {stat.value}
                    </p>
                    {stat.title === t("dashboard.openIncidents") && stats && stats.openIncidents > 0 && (
                      <span className="relative flex h-2.5 w-2.5 shrink-0">
                        <span
                          className="absolute inline-flex h-full w-full rounded-full animate-ping opacity-75"
                          style={{ background: "#ef4444" }}
                        />
                        <span
                          className="relative inline-flex h-2.5 w-2.5 rounded-full"
                          style={{ background: "#ef4444" }}
                        />
                      </span>
                    )}
                  </div>
                  {/* Accent underline */}
                  <div
                    className="h-[1.5px] w-7 mt-2.5 opacity-50 rounded-[1px]"
                    style={{ background: stat.accent }}
                  />
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* ── Pie charts ── */}
      {stats && (
        <div className="grid gap-6 lg:grid-cols-2 mb-8">
          {[
            {
              title: t("dashboard.stationsBreakdown"),
              data: [
                { name: t("status.ACTIVE"), value: stats.activeStations, color: "#22c55e" },
                { name: t("status.MAINTENANCE"), value: stats.maintenanceStations, color: "#f59e0b" },
                { name: t("status.INACTIVE"), value: stats.inactiveStations, color: "#ef4444" },
              ].filter((d) => d.value > 0),
            },
            {
              title: t("dashboard.schedulesBreakdown"),
              data: [
                { name: t("status.ACTIVE"), value: stats.activeSchedules, color: "#1c949c" },
                { name: t("status.DELAYED"), value: stats.delayedSchedules, color: "#f59e0b" },
                { name: t("status.CANCELLED"), value: stats.cancelledSchedules, color: "#ef4444" },
              ].filter((d) => d.value > 0),
            },
          ].map(({ title, data }) => (
            <div key={title} className="ops-card">
              {/* Top accent gradient line */}
              <div className="ops-accent-line" />
              <div className="ops-card-header flex flex-wrap items-center justify-between gap-2">
                <h3 className="ops-card-title">{title}</h3>
                <div className="flex gap-3">
                  {data.map((d) => (
                    <div key={d.name} className="flex items-center gap-1.25">
                      <div
                        className="w-1.75 h-1.75 rounded-full shrink-0"
                        style={{ background: d.color }}
                      />
                      <span className="font-mono text-[9.5px] text-muted-foreground tracking-[0.06em]">
                        {d.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="py-3">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={data}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {data.map((d) => (
                        <Cell key={d.name} fill={d.color} opacity={0.88} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={tooltipStyle}
                      itemStyle={{
                        color: isDark ? "#e2e8f0" : "#1e293b",
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 11,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Hourly bar chart ── */}
      {hourlyLoading ? (
        <Skeleton className="h-80 rounded-xl mb-8" />
      ) : hourlyFailed ? (
        <div className="ops-card mb-8">
          <ErrorState onRetry={refetchHourly} />
        </div>
      ) : hourlyData.length === 0 ? (
        <p className="ops-card ops-mono-data text-center py-8 mb-8">
          {t("dashboard.noHourly")}
        </p>
      ) : (
        <motion.div variants={fadeUp} initial="hidden" animate="show">
          <div className="ops-card mb-8">
            {/* Top accent gradient line */}
            <div className="ops-accent-line" />
            <div className="ops-card-header flex items-center justify-between">
              <div>
                <h3 className="ops-card-title mb-0.5">
                  {t("dashboard.weekdayDistribution")}
                </h3>
                <p className="ops-card-subtitle">
                  {t("dashboard.schedulesPerHour")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 bg-muted rounded-md px-2.5 py-1.25">
                <TrendingUp className="w-3 h-3 text-muted-foreground" />
                <span className="font-mono text-[10.5px] text-muted-foreground tracking-[0.06em]">
                  {t("dashboard.total", {
                    count: hourlyData.reduce((a, b) => a + b.count, 0),
                  })}
                </span>
              </div>
            </div>
            <div className="pt-5 pr-4 pb-3 pl-2">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart
                  data={hourlyData}
                  margin={{ top: 4, right: 8, left: -22, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="2 4"
                    stroke={
                      isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)"
                    }
                    vertical={false}
                  />
                  <XAxis
                    dataKey="hour"
                    tickFormatter={(v) => v.replace(":00", "h")}
                    tick={{
                      fontSize: 10,
                      fontFamily: "'JetBrains Mono', monospace",
                      fill: isDark
                        ? "rgba(148,163,184,0.6)"
                        : "rgba(71,85,105,0.7)",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{
                      fontSize: 10,
                      fontFamily: "'JetBrains Mono', monospace",
                      fill: isDark
                        ? "rgba(148,163,184,0.6)"
                        : "rgba(71,85,105,0.7)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <RechartsTooltip
                    contentStyle={tooltipStyle}
                    itemStyle={{
                      color: isDark ? "#e2e8f0" : "#1e293b",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 11,
                    }}
                    cursor={{
                      fill: isDark
                        ? "rgba(255,255,255,0.04)"
                        : "rgba(0,0,0,0.04)",
                      radius: 4,
                    }}
                    labelFormatter={(v) => `${v}`}
                    formatter={(value) => [
                      t("dashboard.scheduleCount", { count: Number(value) }),
                      t("dashboard.count"),
                    ]}
                  />
                  <Bar
                    dataKey="count"
                    fill="#1c949c"
                    radius={[4, 4, 0, 0]}
                    opacity={0.85}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Station & Schedule tables ── */}
      <motion.div variants={fadeUp} initial="hidden" animate="show">
        <Tabs defaultValue="stations">
          <div className="flex items-center justify-between mb-4">
            <TabsList>
              <TabsTrigger value="stations">
                <MapPin className="w-3.25 h-3.25 mr-1.5" />
                {t("nav.stations")}
              </TabsTrigger>
              <TabsTrigger value="schedules">
                <Clock className="w-3.25 h-3.25 mr-1.5" />
                {t("nav.schedules")}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="stations">
            <div className="ops-card">
              {/* Top accent gradient line */}
              <div className="ops-accent-line" />
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="ops-table-head px-4 py-3">
                        {t("stations.code")}
                      </TableHead>
                      <TableHead className="ops-table-head">{t("dashboard.name")}</TableHead>
                      <TableHead className="ops-table-head hidden sm:table-cell">
                        {t("stations.location")}
                      </TableHead>
                      <TableHead className="ops-table-head text-right px-4 py-3">
                        {t("stations.status")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stations.slice(0, 10).map((station) => (
                      <TableRow key={station.id} className="hover:bg-muted/30">
                        <TableCell className="px-4 py-3">
                          <div className="h-7.5 w-7.5 rounded-md bg-primary/10 flex items-center justify-center font-mono text-[10px] font-bold text-primary tracking-[-0.02em]">
                            {station.code}
                          </div>
                        </TableCell>
                        <TableCell className="ops-user-name">
                          {station.name}
                        </TableCell>
                        <TableCell className="ops-mono-data hidden sm:table-cell">
                          {station.location}
                        </TableCell>
                        <TableCell className="text-right px-4 py-3">
                          <Badge
                            variant={
                              station.status === "ACTIVE"
                                ? "success"
                                : station.status === "MAINTENANCE"
                                  ? "warning"
                                  : "destructive"
                            }
                          >
                            {t(`status.${station.status}`).toUpperCase()}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {stationsLoading &&
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={4} className="px-4 py-3">
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        </TableRow>
                      ))}
                    {stationsData?.stations.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="ops-mono-data text-center py-8">
                          {t("stations.noStations")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {stationsFailed && <ErrorState onRetry={refetchStations} />}
            </div>
          </TabsContent>

          <TabsContent value="schedules">
            <div className="ops-card">
              {/* Top accent gradient line */}
              <div className="ops-accent-line" />
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {[
                        t("dashboard.train"),
                        t("schedules.route"),
                        t("schedules.time"),
                        t("stations.status"),
                      ].map((h, i) => (
                        <TableHead
                          key={h}
                          className={[
                            "ops-table-head",
                            i === 0 || i === 3 ? "px-4 py-3" : "",
                            i === 2 ? "hidden sm:table-cell" : "",
                            i === 3 ? "text-right" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {h}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schedules.slice(0, 10).map((schedule) => (
                      <TableRow key={schedule.id} className="hover:bg-muted/30">
                        <TableCell className="ops-train-cell px-4 py-3">
                          {schedule.trainNumber}
                        </TableCell>
                        <TableCell className="font-['Sora',sans-serif] text-[13px]">
                          <span>{schedule.departureStation?.name}</span>
                          <span className="text-muted-foreground mx-1.5 font-mono text-[11px]">
                            →
                          </span>
                          <span>{schedule.arrivalStation?.name}</span>
                        </TableCell>
                        <TableCell className="ops-mono-data hidden sm:table-cell">
                          {schedule.departureTime}
                          <span className="mx-1 opacity-40">—</span>
                          {schedule.arrivalTime}
                        </TableCell>
                        <TableCell className="text-right px-4 py-3">
                          <Badge
                            variant={
                              schedule.status === "ACTIVE"
                                ? "success"
                                : schedule.status === "DELAYED"
                                  ? "warning"
                                  : "destructive"
                            }
                          >
                            {t(`status.${schedule.status}`).toUpperCase()}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {schedulesLoading &&
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={4} className="px-4 py-3">
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        </TableRow>
                      ))}
                    {schedulesData?.schedules.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="ops-mono-data text-center py-8">
                          {t("schedules.noSchedules")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {schedulesFailed && <ErrorState onRetry={refetchSchedules} />}
            </div>
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}

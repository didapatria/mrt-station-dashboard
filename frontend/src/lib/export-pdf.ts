import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import i18n from "@/i18n";
import { dateLocale } from "@/lib/format";
import type { Station, Schedule } from "@/types";
import type { DashboardStats } from "@/services/dashboard.service";

export function exportDashboardPDF(
  stats: DashboardStats,
  stations: Station[],
  schedules: Schedule[],
) {
  const { t } = i18n;
  const doc = new jsPDF();
  const now = new Date().toLocaleDateString(dateLocale(), {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Title
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text(t("report.title"), 14, 22);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100);
  doc.text(t("report.generated", { time: now }), 14, 30);
  doc.text(t("common.disclaimer"), 14, 36);

  // Stats
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0);
  doc.text(t("report.overview"), 14, 44);

  autoTable(doc, {
    startY: 48,
    head: [[t("report.metric"), t("report.value")]],
    body: [
      [t("dashboard.totalStations"), String(stats.totalStations)],
      [t("dashboard.activeStations"), String(stats.activeStations)],
      [t("report.maintenanceStations"), String(stats.maintenanceStations)],
      [t("report.inactiveStations"), String(stats.inactiveStations)],
      [t("dashboard.totalSchedules"), String(stats.totalSchedules)],
      [t("dashboard.activeSchedules"), String(stats.activeSchedules)],
      [t("report.delayedSchedules"), String(stats.delayedSchedules)],
      [t("report.cancelledSchedules"), String(stats.cancelledSchedules)],
      [t("dashboard.totalUsers"), String(stats.totalUsers)],
    ],
    theme: "grid",
    headStyles: { fillColor: [11, 122, 130] },
    styles: { fontSize: 9 },
  });

  // Stations table
  const stationsY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 12;
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(t("nav.stations"), 14, stationsY);

  autoTable(doc, {
    startY: stationsY + 4,
    head: [["#", t("stations.code"), t("dashboard.name"), t("stations.location"), t("stations.status")]],
    body: stations.map((s, i) => [
      String(i + 1),
      s.code,
      s.name,
      s.location,
      t(`status.${s.status}`),
    ]),
    theme: "grid",
    headStyles: { fillColor: [11, 122, 130] },
    styles: { fontSize: 8 },
  });

  // Schedules table (new page if needed)
  const schedulesY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 12;
  if (schedulesY > 250) doc.addPage();
  const sY = schedulesY > 250 ? 20 : schedulesY;

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(t("nav.schedules"), 14, sY);

  autoTable(doc, {
    startY: sY + 4,
    head: [[
      t("dashboard.train"),
      t("report.from"),
      t("report.to"),
      t("report.departure"),
      t("report.arrival"),
      t("report.day"),
      t("stations.status"),
    ]],
    body: schedules
      .slice(0, 50)
      .map((s) => [
        s.trainNumber,
        s.departureStation?.code || s.departureStationId,
        s.arrivalStation?.code || s.arrivalStationId,
        s.departureTime,
        s.arrivalTime,
        t(`dayType.${s.dayType}`),
        t(`status.${s.status}`),
      ]),
    theme: "grid",
    headStyles: { fillColor: [11, 122, 130] },
    styles: { fontSize: 7 },
  });

  doc.save("station-dashboard-demo-report.pdf");
}

import { useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, AlertTriangle, CheckCircle, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { OpsCard } from "@/components/OpsCard";
import { SkeletonTable } from "@/components/Skeleton";
import { usePublicStations } from "@/hooks/use-stations";
import { usePermission } from "@/hooks/use-permission";
import { timeAgo } from "@/lib/format";
import { usePageMeta } from "@/hooks/use-page-meta";
import {
  useIncidents,
  useCreateIncident,
  useUpdateIncident,
  useResolveIncident,
  useDeleteIncident,
} from "@/hooks/use-incidents";
import type { Incident } from "@/types";

const SEVERITY_COLORS = {
  CRITICAL: {
    text: "#ef4444",
    bg: "rgba(239,68,68,0.1)",
    border: "rgba(239,68,68,0.3)",
  },
  HIGH: {
    text: "#f97316",
    bg: "rgba(249,115,22,0.1)",
    border: "rgba(249,115,22,0.3)",
  },
  MEDIUM: {
    text: "#eab308",
    bg: "rgba(234,179,8,0.1)",
    border: "rgba(234,179,8,0.3)",
  },
  LOW: {
    text: "#22c55e",
    bg: "rgba(34,197,94,0.1)",
    border: "rgba(34,197,94,0.3)",
  },
} as const;

const STATUS_COLORS = {
  OPEN: {
    text: "#ef4444",
    bg: "rgba(239,68,68,0.1)",
    border: "rgba(239,68,68,0.3)",
  },
  MONITORING: {
    text: "#f59e0b",
    bg: "rgba(245,158,11,0.1)",
    border: "rgba(245,158,11,0.3)",
  },
  RESOLVED: {
    text: "#6b7280",
    bg: "rgba(107,114,128,0.1)",
    border: "rgba(107,114,128,0.3)",
  },
} as const;

const SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
const STATUSES = ["OPEN", "MONITORING", "RESOLVED"] as const;

function SeverityBadge({
  severity,
}: {
  severity: keyof typeof SEVERITY_COLORS;
}) {
  const { t } = useTranslation();
  const c = SEVERITY_COLORS[severity];
  return (
    <span
      className="font-mono text-[10px] px-1.5 py-0.5 rounded border uppercase tracking-wide"
      style={{ color: c.text, background: c.bg, borderColor: c.border }}
    >
      {t(`severity.${severity}`).toUpperCase()}
    </span>
  );
}

function StatusBadge({ status }: { status: keyof typeof STATUS_COLORS }) {
  const { t } = useTranslation();
  const c = STATUS_COLORS[status];
  return (
    <span
      className="font-mono text-[10px] px-1.5 py-0.5 rounded border uppercase tracking-wide"
      style={{ color: c.text, background: c.bg, borderColor: c.border }}
    >
      {t(`status.${status}`).toUpperCase()}
    </span>
  );
}

const createSchema = (t: TFunction) => z.object({
  title: z.string().min(1, t("validation.incidentTitle")).max(200, t("validation.incidentTitle")),
  description: z.string().optional(),
  severity: z.enum(SEVERITIES),
  stationId: z.string().optional(),
});
type FormValues = z.infer<ReturnType<typeof createSchema>>;

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.04 } },
};
const row = {
  hidden: { opacity: 0, x: -6 },
  show: { opacity: 1, x: 0, transition: { duration: 0.18 } },
};

const MotionTableBody = motion(TableBody);
const MotionTableRow = motion(TableRow);

export default function IncidentsPage() {
  const { t } = useTranslation();
  usePageMeta({ title: t("nav.incidents"), path: "/incidents" });
  const { can } = usePermission();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Incident | null>(null);
  const [resolveTarget, setResolveTarget] = useState<Incident | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Incident | null>(null);

  const { data, isLoading, isLoadingError, refetch } = useIncidents({
    page,
    limit: 10,
    search: search || undefined,
    status: statusFilter || undefined,
    severity: severityFilter || undefined,
  });

  const { data: stationsData } = usePublicStations();
  const stations = stationsData ?? [];

  const createMutation = useCreateIncident();
  const updateMutation = useUpdateIncident();
  const resolveMutation = useResolveIncident();
  const deleteMutation = useDeleteIncident();

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      title: "",
      description: "",
      severity: "MEDIUM",
      stationId: "none",
    },
  });

  const editForm = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      title: "",
      description: "",
      severity: "MEDIUM",
      stationId: "none",
    },
  });

  function openEdit(incident: Incident) {
    setEditTarget(incident);
    editForm.reset({
      title: incident.title,
      description: incident.description ?? "",
      severity: incident.severity,
      stationId: incident.stationId ?? "none",
    });
  }

  async function handleCreate(values: FormValues) {
    await createMutation.mutateAsync({
      title: values.title,
      description: values.description || undefined,
      severity: values.severity,
      stationId:
        values.stationId && values.stationId !== "none"
          ? values.stationId
          : null,
    });
    setCreateOpen(false);
    form.reset();
  }

  async function handleEdit(values: FormValues) {
    if (!editTarget) return;
    await updateMutation.mutateAsync({
      id: editTarget.id,
      data: {
        title: values.title,
        description: values.description || undefined,
        severity: values.severity,
        stationId:
          values.stationId && values.stationId !== "none"
            ? values.stationId
            : null,
      },
    });
    setEditTarget(null);
  }

  async function handleResolve() {
    if (!resolveTarget) return;
    await resolveMutation.mutateAsync(resolveTarget.id);
    setResolveTarget(null);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  }

  const incidents = data?.incidents ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("incidents.title")}
        subtitle={t("incidents.subtitle")}
        right={
          can("incidents.create") && (
            <Button onClick={() => setCreateOpen(true)} size="sm">
              <Plus className="h-4 w-4 mr-1.5" />
              {t("incidents.reportIncident")}
            </Button>
          )
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={severityFilter}
          onValueChange={(v) => {
            setSeverityFilter(v === "ALL" ? "" : v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-36 h-8 text-xs font-mono">
            <SelectValue placeholder={t("incidents.severity")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("incidents.allSeverities")}</SelectItem>
            {SEVERITIES.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`severity.${value}`).toUpperCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v === "ALL" ? "" : v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-36 h-8 text-xs font-mono">
            <SelectValue placeholder={t("incidents.status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("common.allStatus")}</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`status.${value}`).toUpperCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          className="w-52 h-8 text-xs"
          placeholder={t("incidents.searchPlaceholder")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />

        {(search || statusFilter || severityFilter) && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => {
              setSearch("");
              setStatusFilter("");
              setSeverityFilter("");
              setPage(1);
            }}
          >
            {t("common.reset")}
          </Button>
        )}
      </div>

      {/* Table */}
      <OpsCard>
        {isLoading ? (
          <SkeletonTable rows={6} columns={7} />
        ) : isLoadingError ? (
          <ErrorState onRetry={refetch} />
        ) : incidents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <AlertTriangle className="h-8 w-8 opacity-30" />
            <p className="text-sm">{t("incidents.noIncidents")}</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-mono text-[10px] uppercase tracking-widest w-24">
                  {t("incidents.severity")}
                </TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-widest">
                  {t("incidents.incidentTitle")}
                </TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-widest w-32">
                  {t("incidents.station")}
                </TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-widest w-28">
                  {t("incidents.status")}
                </TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-widest w-28">
                  {t("incidents.reporter")}
                </TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-widest w-24">
                  {t("incidents.time")}
                </TableHead>
                <TableHead className="font-mono text-[10px] uppercase tracking-widest w-24 text-right">
                  {t("common.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <MotionTableBody variants={stagger} initial="hidden" animate="show">
              <AnimatePresence>
                {incidents.map((incident) => (
                  <MotionTableRow
                    key={incident.id}
                    variants={row}
                    className="border-b transition-colors hover:bg-muted/30"
                  >
                    <TableCell>
                      <SeverityBadge severity={incident.severity} />
                    </TableCell>
                    <TableCell className="max-w-60 truncate text-sm">
                      {incident.title}
                    </TableCell>
                    <TableCell>
                      {incident.station ? (
                        <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">
                          {incident.station.code}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {t("incidents.systemWide")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={incident.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {incident.reportedBy.name}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {timeAgo(incident.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        {can("incidents.resolve") &&
                          incident.status !== "RESOLVED" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title={t("incidents.resolve")}
                              onClick={() => setResolveTarget(incident)}
                            >
                              <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                            </Button>
                          )}
                        {can("incidents.edit") && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title={t("common.edit")}
                            onClick={() => openEdit(incident)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {can("incidents.delete") && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title={t("common.delete")}
                            onClick={() => setDeleteTarget(incident)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </MotionTableRow>
                ))}
              </AnimatePresence>
            </MotionTableBody>
          </Table>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t text-xs text-muted-foreground">
            <span>
              {t("common.pageOf", { page, total: totalPages })}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {t("common.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </OpsCard>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("incidents.createIncident")}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={form.handleSubmit(handleCreate)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="create-title">{t("incidents.incidentTitle")} *</Label>
              <Input id="create-title" {...form.register("title")} />
              {form.formState.errors.title && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.title.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-description">{t("incidents.description")}</Label>
              <Textarea
                id="create-description"
                {...form.register("description")}
                rows={3}
              />
              {form.formState.errors.description && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t("incidents.severity")} *</Label>
              <Controller
                control={form.control}
                name="severity"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEVERITIES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(`severity.${value}`).toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {form.formState.errors.severity && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.severity.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t("incidents.station")}</Label>
              <Controller
                control={form.control}
                name="stationId"
                render={({ field }) => (
                  <Select
                    value={field.value ?? "none"}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("incidents.systemWide")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        {t("incidents.systemWide")}
                      </SelectItem>
                      {stations.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.code} — {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending
                  ? t("incidents.reporting")
                  : t("incidents.reportIncident")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("incidents.editIncident")}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={editForm.handleSubmit(handleEdit)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-title">{t("incidents.incidentTitle")} *</Label>
              <Input id="edit-title" {...editForm.register("title")} />
              {editForm.formState.errors.title && (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.title.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-description">{t("incidents.description")}</Label>
              <Textarea
                id="edit-description"
                {...editForm.register("description")}
                rows={3}
              />
              {editForm.formState.errors.description && (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.description.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t("incidents.severity")} *</Label>
              <Controller
                control={editForm.control}
                name="severity"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEVERITIES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(`severity.${value}`).toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {editForm.formState.errors.severity && (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.severity.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t("incidents.station")}</Label>
              <Controller
                control={editForm.control}
                name="stationId"
                render={({ field }) => (
                  <Select
                    value={field.value ?? "none"}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("incidents.systemWide")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        {t("incidents.systemWide")}
                      </SelectItem>
                      {stations.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.code} — {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? t("profile.saving") : t("incidents.saveChanges")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Resolve AlertDialog */}
      <AlertDialog
        open={!!resolveTarget}
        onOpenChange={(open) => !open && setResolveTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("incidents.confirmResolve")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("incidents.resolveWarning")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleResolve}
              disabled={resolveMutation.isPending}
            >
              {resolveMutation.isPending ? t("incidents.resolving") : t("incidents.resolve")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete AlertDialog */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("incidents.confirmDelete")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("incidents.deleteWarning")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? t("incidents.deleting") : t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

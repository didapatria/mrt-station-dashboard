import type { UserRole } from "@/lib/tokens";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Eye, Search, Trash2, Shield, ShieldCheck, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { SortableTableHead } from "@/components/SortableTableHead";
import { useUsers, useUpdateUserRole, useDeleteUser } from "@/hooks/use-users";
import { useSortable } from "@/hooks/use-sortable";
import { useDebounce } from "@/hooks/use-debounce";
import { useAuthStore } from "@/store/auth.store";
import { dateLocale } from "@/lib/format";
import { usePageMeta } from "@/hooks/use-page-meta";
import type { User } from "@/types";

const PROTECTED_EMAILS = [
  "admin@example.com",
  "operator@example.com",
];

export default function UsersPage() {
  const { t } = useTranslation();
  usePageMeta({ title: t("nav.users"), path: "/users" });
  const currentUser = useAuthStore((s) => s.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [roleFilter, setRoleFilter] = useState<string>(
    searchParams.get("role") ?? "ALL",
  );
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (roleFilter !== "ALL") params.set("role", roleFilter);
    if (page > 1) params.set("page", String(page));
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, roleFilter, page, setSearchParams]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleRoleFilterChange = (value: string) => {
    setRoleFilter(value);
    setPage(1);
  };

  const { data, isLoading, isLoadingError, refetch } = useUsers({
    page,
    search: debouncedSearch || undefined,
    role: roleFilter !== "ALL" ? roleFilter : undefined,
    limit: 10,
  });

  const users = data?.users ?? [];
  const meta = data?.meta ?? null;
  const {
    sorted: sortedUsers,
    sortConfig,
    requestSort,
  } = useSortable<User>(users, "name");

  const updateRoleMutation = useUpdateUserRole();
  const deleteMutation = useDeleteUser();

  const handleRoleChange = async (
    userId: string,
    newRole: UserRole,
  ) => {
    try {
      await updateRoleMutation.mutateAsync({ id: userId, role: newRole });
      toast.success(t("users.roleUpdated"));
    } catch {
      toast.error(t("users.roleFailed"));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      setDeleteConfirm(null);
      toast.success(t("users.userDeleted"));
    } catch {
      toast.error(t("users.deleteFailed"));
    }
  };

  const totalCount = meta?.total ?? users.length;

  return (
    <div>
      <PageHeader
        title={t("users.title")}
        subtitle={[
          t("users.registry"),
          t("users.systemAccess"),
          ...(data ? [t("common.entries", { count: totalCount })] : []),
        ].join(" · ")}
      />

      {/* Filter Bar */}
      <div className="ops-card p-[14px_18px] mb-4 flex flex-row gap-2.5 items-center flex-wrap">
        <div className="relative flex-1 min-w-45">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder={t("common.search")}
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={roleFilter} onValueChange={handleRoleFilterChange}>
          <SelectTrigger className="w-35">
            <SelectValue placeholder={t("profile.role")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("users.allRoles")}</SelectItem>
            <SelectItem value="ADMIN">{t("role.ADMIN")}</SelectItem>
            <SelectItem value="OPERATOR">{t("role.OPERATOR")}</SelectItem>
            <SelectItem value="VIEWER">{t("role.VIEWER")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Users Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="ops-card">
          <div className="ops-accent-line" />

          {/* Card Section Header */}
          <div className="ops-card-header flex items-baseline gap-2.5">
            <span className="ops-card-title">{t("users.list")}</span>
            <span className="ops-card-subtitle mt-0">{t("users.allAccounts")}</span>
          </div>

          <Table>
            <TableHeader>
              <TableRow className="bg-black/2">
                <SortableTableHead<User>
                  label={t("users.user")}
                  sortKey="name"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                  className="ops-table-head"
                />
                <SortableTableHead<User>
                  label={t("auth.email")}
                  sortKey="email"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                  className="ops-table-head hidden sm:table-cell"
                />
                <SortableTableHead<User>
                  label={t("profile.role")}
                  sortKey="role"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                  className="ops-table-head"
                />
                <SortableTableHead<User>
                  label={t("users.joined")}
                  sortKey="createdAt"
                  sortConfig={sortConfig}
                  onSort={requestSort}
                  className="ops-table-head hidden md:table-cell"
                />
                <TableHead className="ops-table-head text-right w-25">
                  {t("common.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-9 w-9 rounded-full" />
                          <Skeleton className="h-4 w-28" />
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Skeleton className="h-4 w-40" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Skeleton className="h-4 w-24" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-8 w-16 ml-auto" />
                      </TableCell>
                    </TableRow>
                  ))
                : sortedUsers.map((user) => {
                    const isProtected = PROTECTED_EMAILS.includes(user.email);
                    return (
                      <TableRow
                        key={user.id}
                        className="hover:bg-muted/30"
                        style={{
                          transition: "background 0.12s ease",
                          borderLeft:
                            user.role === "ADMIN"
                              ? "2px solid rgba(28,148,156,0.3)"
                              : undefined,
                        }}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-9 w-9">
                              <AvatarImage
                                src={
                                  user.avatarUrl ||
                                  `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(user.name)}`
                                }
                                alt={user.name}
                              />
                              <AvatarFallback
                                className="font-mono text-[13px] font-bold"
                                style={{
                                  background:
                                    user.role === "ADMIN"
                                      ? "rgba(16,185,129,0.15)"
                                      : "rgba(28,148,156,0.15)",
                                  color:
                                    user.role === "ADMIN"
                                      ? "#10b981"
                                      : "var(--color-primary)",
                                }}
                              >
                                {user.name.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="ops-user-name">{user.name}</p>
                                {isProtected && (
                                  <span className="ops-badge-default">
                                    {t("users.default")}
                                  </span>
                                )}
                              </div>
                              <p className="ops-mono-data sm:hidden m-0">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="ops-mono-data hidden sm:table-cell">
                          {user.email}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={user.role}
                            onValueChange={(val) =>
                              handleRoleChange(
                                user.id,
                                val as UserRole,
                              )
                            }
                            disabled={
                              user.id === currentUser?.id || isProtected
                            }
                          >
                            <SelectTrigger className="w-32.5 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ADMIN">
                                <span className="flex items-center gap-1.5">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  {t("role.ADMIN")}
                                </span>
                              </SelectItem>
                              <SelectItem value="OPERATOR">
                                <span className="flex items-center gap-1.5">
                                  <Shield className="h-3.5 w-3.5" />
                                  {t("role.OPERATOR")}
                                </span>
                              </SelectItem>
                              <SelectItem value="VIEWER">
                                <span className="flex items-center gap-1.5">
                                  <Eye className="h-3.5 w-3.5" />
                                  {t("role.VIEWER")}
                                </span>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="ops-mono-data hidden md:table-cell">
                          {new Date(user.createdAt).toLocaleDateString(
                            dateLocale(),
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            },
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {user.id === currentUser?.id ? (
                            <span className="ops-badge-you">{t("users.you")}</span>
                          ) : isProtected ? (
                            <span className="ops-badge-protected">
                              {t("users.protected")}
                            </span>
                          ) : (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive hover:text-destructive"
                                    onClick={() => setDeleteConfirm(user.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  {t("common.delete")}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
        </div>
      </motion.div>

      {isLoadingError && <ErrorState onRetry={refetch} />}
      {data && sortedUsers.length === 0 && (
        <EmptyState
          icon={UserCog}
          title={debouncedSearch ? t("users.notFound") : t("users.noUsers")}
          description={
            debouncedSearch
              ? t("users.notFoundDescription", { query: debouncedSearch })
              : t("users.noUsersDescription")
          }
        />
      )}

      {meta && meta.totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          onPageChange={setPage}
        />
      )}

      {/* Delete Confirmation */}
      <AlertDialog
        open={deleteConfirm !== null}
        onOpenChange={() => setDeleteConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="ops-card-title">
              {t("common.delete")}
            </AlertDialogTitle>
            <AlertDialogDescription className="ops-mono-data">
              {t("users.deleteConfirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending
                ? t("common.loading")
                : t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

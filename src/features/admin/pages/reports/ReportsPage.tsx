// src/features/admin/pages/reports/ReportsPage.tsx
import { useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Flag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusPill } from "@/components/emimood/atoms/StatusPill";
import { SearchInput, SimpleSelect } from "@/components/emimood/molecules/filters";
import { PageHeader } from "@/components/emimood/molecules/PageHeader";
import { ErrorState } from "@/components/emimood/molecules/states";
import { ConfirmDialog } from "@/components/emimood/organisms/dialogs";
import { DataTable, type Column } from "@/components/emimood/organisms/DataTable";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { Page, Publication } from "@/features/enseignant/api/types";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/errors";
import { fmtDateTime } from "@/lib/format";
import { useActiveUniversity } from "../../hooks/useActiveUniversity";
import { useAdminSearch, useDebouncedQ } from "../../hooks/useAdminSearch";
import { adminKeys } from "../../keys";

export type ReportStatus = "open" | "in_progress" | "resolved";

export type ReportItem = {
  id: string;
  reporter_id: string;
  reporter_name: string | null;
  reporter_email: string | null;
  university_id: string | null;
  subject: string;
  message: string;
  status: ReportStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
};

const STATUS_META: Record<
  ReportStatus,
  { label: string; tone: "warning" | "info" | "success" }
> = {
  open: { label: "Ouvert", tone: "warning" },
  in_progress: { label: "En cours", tone: "info" },
  resolved: { label: "Résolu", tone: "success" },
};

const STATUS_OPTIONS = [
  { value: "open", label: "Ouverts" },
  { value: "in_progress", label: "En cours" },
  { value: "resolved", label: "Résolus" },
];

export function ReportsPage() {
  const { universityId } = useActiveUniversity();
  const [search, setSearch] = useAdminSearch();
  const onQ = useCallback((value: string) => setSearch({ q: value }), [setSearch]);
  const [q, setQ] = useDebouncedQ(search.q, onQ);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [selected, setSelected] = useState<ReportItem | null>(null);
  const [nextStatus, setNextStatus] = useState<ReportStatus>("in_progress");
  const [adminNote, setAdminNote] = useState("");
  const [toDelete, setToDelete] = useState<ReportItem | null>(null);
  const client = useQueryClient();

  const reports = useQuery({
    queryKey: adminKeys.list("reports", {
      universityId,
      status: statusFilter,
      q: search.q ?? "",
      page: search.page ?? 1,
      page_size: search.page_size ?? 20,
    }),
    queryFn: () =>
      api<Page<ReportItem>>("/reports/", {
        query: {
          page: String(search.page ?? 1),
          page_size: String(search.page_size ?? 20),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(universityId ? { university_id: universityId } : {}),
          ...(search.q ? { q: search.q } : {}),
        },
      }),
  });

  const reportedPosts = useQuery({
    queryKey: ["admin", "reported-publications", universityId],
    queryFn: () =>
      api<Page<Publication>>("/publications/", {
        query: { only_reported: "true", page: "1", page_size: "50" },
      }),
  });

  const updateReport = useMutation({
    mutationFn: (v: { id: string; status: ReportStatus; admin_note: string | null }) =>
      api<ReportItem>(`/reports/${v.id}/status`, {
        method: "PATCH",
        body: { status: v.status, admin_note: v.admin_note },
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminKeys.resource("reports") });
      toast.success("Signalement mis à jour");
      setSelected(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const deleteReport = useMutation({
    mutationFn: (id: string) => api(`/reports/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminKeys.resource("reports") });
      toast.success("Signalement supprimé");
      setToDelete(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const togglePostStatus = useMutation({
    mutationFn: (v: { id: string; status: "published" | "hidden" }) =>
      api<Publication>(`/publications/${v.id}/status`, {
        method: "PATCH",
        body: { status: v.status },
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["admin", "reported-publications"] });
      toast.success("Statut de la publication mis à jour");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const openDetail = (item: ReportItem) => {
    setSelected(item);
    setNextStatus(item.status);
    setAdminNote(item.admin_note ?? "");
  };

  const columns: Column<ReportItem>[] = [
    {
      header: "Sujet",
      cell: (item) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{item.subject}</p>
          <p className="truncate text-xs text-muted-foreground">
            {item.reporter_name ?? item.reporter_email ?? "Utilisateur"}
          </p>
        </div>
      ),
    },
    {
      header: "Statut",
      cell: (item) => {
        const meta = STATUS_META[item.status];
        return <StatusPill tone={meta.tone}>{meta.label}</StatusPill>;
      },
    },
    { header: "Date", cell: (item) => fmtDateTime(item.created_at) },
    {
      header: "Actions",
      className: "w-28 text-right",
      cell: (item) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" onClick={() => openDetail(item)}>
            Traiter
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive hover:text-destructive"
            aria-label={`Supprimer ${item.subject}`}
            onClick={() => setToDelete(item)}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Signalements & modération"
        description="Suivez les signalements envoyés par les utilisateurs et modérez les publications signalées."
      />

      <Tabs defaultValue="tickets">
        <TabsList className="mb-4">
          <TabsTrigger value="tickets">Tickets de signalement</TabsTrigger>
          <TabsTrigger value="publications">
            Publications signalées
            {(reportedPosts.data?.total ?? 0) > 0 && (
              <span className="ml-2 rounded-full bg-warning/20 px-1.5 py-0.5 text-[11px] font-bold text-warning">
                {reportedPosts.data?.total}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tickets">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-72">
              <SearchInput value={q} onChange={setQ} label="Rechercher un signalement" />
            </div>
            <div className="w-full sm:w-48">
              <SimpleSelect
                id="filter-report-status"
                placeholder="Statut"
                value={statusFilter}
                onChange={(v) => setStatusFilter(v ?? "")}
                options={STATUS_OPTIONS}
                allLabel="Tous les statuts"
              />
            </div>
          </div>

          <DataTable
            caption="Liste des signalements"
            columns={columns}
            rows={reports.data?.items}
            loading={reports.isLoading}
            error={reports.error}
            onRowClick={openDetail}
            onRetry={() => void reports.refetch()}
            empty={
              <p className="py-10 text-center text-sm text-muted-foreground">
                Aucun signalement pour le moment.
              </p>
            }
            pagination={
              reports.data
                ? {
                    page: reports.data.page,
                    pages: reports.data.pages,
                    total: reports.data.total,
                    pageSize: reports.data.page_size,
                    onPage: (page) => setSearch({ page }, false),
                    onPageSize: (page_size) => setSearch({ page_size }),
                  }
                : undefined
            }
          />
        </TabsContent>

        <TabsContent value="publications">
          {reportedPosts.error ? (
            <ErrorState
              error={reportedPosts.error}
              onRetry={() => void reportedPosts.refetch()}
            />
          ) : reportedPosts.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (reportedPosts.data?.items ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
              Aucune publication signalée.
            </p>
          ) : (
            <ul className="grid gap-3">
              {(reportedPosts.data?.items ?? []).map((post) => {
                const isHidden = post.status === "hidden";
                return (
                  <li
                    key={post.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card p-4 shadow-(--shadow)"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill tone="warning">
                          <Flag className="mr-1 inline size-3" aria-hidden />
                          {post.signals_count} signalement{post.signals_count > 1 ? "s" : ""}
                        </StatusPill>
                        {isHidden && <StatusPill tone="muted">Masquée</StatusPill>}
                        <span className="text-xs text-muted-foreground">
                          {post.author.name} · {fmtDateTime(post.created_at)}
                        </span>
                      </div>
                      {post.title && <h3 className="text-sm font-bold">{post.title}</h3>}
                      <p className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">
                        {post.content}
                      </p>
                    </div>
                    <Button
                      variant={isHidden ? "outline" : "destructive"}
                      size="sm"
                      disabled={togglePostStatus.isPending}
                      onClick={() =>
                        togglePostStatus.mutate({
                          id: post.id,
                          status: isHidden ? "published" : "hidden",
                        })
                      }
                    >
                      {isHidden ? (
                        <>
                          <Eye className="size-4" aria-hidden /> Rétablir
                        </>
                      ) : (
                        <>
                          <EyeOff className="size-4" aria-hidden /> Masquer
                        </>
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.subject}</DialogTitle>
            <DialogDescription>
              Envoyé par {selected?.reporter_name ?? selected?.reporter_email ?? "Utilisateur"} ·{" "}
              {selected ? fmtDateTime(selected.created_at) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-line">
              {selected?.message}
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="report-next-status" className="text-sm font-medium">
                Statut du traitement
              </label>
              <select
                id="report-next-status"
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
              >
                <option value="open">Ouvert</option>
                <option value="in_progress">En cours</option>
                <option value="resolved">Résolu</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="report-admin-note" className="text-sm font-medium">
                Note de suivi / réponse interne
              </label>
              <Textarea
                id="report-admin-note"
                rows={4}
                placeholder="Décrivez la décision ou l’action prise…"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Annuler
            </Button>
            <Button
              disabled={updateReport.isPending || !selected}
              onClick={() => {
                if (!selected) return;
                updateReport.mutate({
                  id: selected.id,
                  status: nextStatus,
                  admin_note: adminNote.trim() || null,
                });
              }}
            >
              {updateReport.isPending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Supprimer le signalement « ${toDelete?.subject ?? ""} » ?`}
        description="Cette action est définitive."
        confirmLabel="Supprimer"
        destructive
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteReport.mutateAsync(toDelete.id);
        }}
      />
    </>
  );
}

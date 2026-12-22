import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusPill } from "@/components/emimood/atoms/StatusPill";
import { PageHeader } from "@/components/emimood/molecules/PageHeader";
import { ErrorState } from "@/components/emimood/molecules/states";
import { ConfirmDialog } from "@/components/emimood/organisms/dialogs";
import { ReportDialog } from "@/components/emimood/organisms/ReportDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/errors";
import { fmtDateTime } from "@/lib/format";

type ReportStatus = "open" | "in_progress" | "resolved";
type ReportItem = {
  id: string;
  subject: string;
  message: string;
  status: ReportStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
};
type Page<T> = { items: T[]; total: number; page: number; page_size: number; pages: number };

const STATUS_META: Record<
  ReportStatus,
  { label: string; tone: "warning" | "info" | "success" }
> = {
  open: { label: "Ouvert", tone: "warning" },
  in_progress: { label: "En cours", tone: "info" },
  resolved: { label: "Résolu", tone: "success" },
};

export function MyReportsView() {
  const client = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [toDelete, setToDelete] = useState<ReportItem | null>(null);

  const reports = useQuery({
    queryKey: ["reports", "mine"],
    queryFn: () =>
      api<Page<ReportItem>>("/reports/mine", {
        query: { page: "1", page_size: "50" },
      }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/reports/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["reports", "mine"] });
      toast.success("Signalement supprimé");
      setToDelete(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const items = reports.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Mes signalements"
        description="Signalez un bug ou un problème et suivez la réponse de l’administration."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" aria-hidden /> Nouveau signalement
          </Button>
        }
      />

      {reports.error ? (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      ) : reports.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <p className="mb-3 text-sm text-muted-foreground">
            Vous n’avez envoyé aucun signalement pour le moment.
          </p>
          <Button variant="outline" onClick={() => setCreateOpen(true)}>
            Envoyer un signalement
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {items.map((report) => {
            const meta = STATUS_META[report.status];
            return (
              <li
                key={report.id}
                className="rounded-xl border bg-card p-4 shadow-(--shadow)"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
                      <span className="text-xs text-muted-foreground">
                        {fmtDateTime(report.created_at)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold">{report.subject}</h3>
                  </div>
                  {report.status === "open" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:text-destructive"
                      aria-label={`Supprimer ${report.subject}`}
                      onClick={() => setToDelete(report)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                  {report.message}
                </p>
                {report.admin_note && (
                  <div className="mt-3 rounded-lg border border-info/30 bg-info/10 p-3 text-sm">
                    <p className="mb-1 text-xs font-semibold text-info">
                      Réponse de la modération
                    </p>
                    <p className="whitespace-pre-line">{report.admin_note}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ReportDialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) void client.invalidateQueries({ queryKey: ["reports", "mine"] });
        }}
      />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Supprimer « ${toDelete?.subject ?? ""} » ?`}
        description="Seuls les signalements encore ouverts peuvent être supprimés."
        confirmLabel="Supprimer"
        destructive
        onConfirm={async () => {
          if (!toDelete) return;
          await remove.mutateAsync(toDelete.id);
        }}
      />
    </>
  );
}

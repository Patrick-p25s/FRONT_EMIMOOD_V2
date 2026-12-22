// pages/academic-year/AcademicYearPage.tsx
import { useState } from "react";
import { CheckCircle2, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { StatusPill } from "@/components/emimood/atoms/StatusPill";
import { PageHeader } from "@/components/emimood/molecules/PageHeader";
import { ConfirmDialog } from "@/components/emimood/organisms/dialogs";
import { DataTable, type Column } from "@/components/emimood/organisms/DataTable";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { fmtDate } from "@/lib/format";
import type { AcademicYear } from "../../api/types";
import { useAdminList } from "../../hooks/useAdminList";
import { useAdminSearch } from "../../hooks/useAdminSearch";
import { useAccademicYearMutations } from "../../hooks/useAccademicYearMutations";
import { AcademicYearForm } from "./AcademicYearForm";

type FormTarget = { kind: "create" } | { kind: "edit"; year: AcademicYear };
type YearAction = { kind: "setCurrent" | "delete"; year: AcademicYear };

export function AcademicYearPage() {
  const [search, setSearch] = useAdminSearch();
  const [target, setTarget] = useState<FormTarget | null>(null);
  const [action, setAction] = useState<YearAction | null>(null);
  const { setCurrent, remove } = useAccademicYearMutations();

  const { data, isLoading, error, refetch } = useAdminList<AcademicYear>(
    "academic-years",
    "/academic-years/",
    {
      page: search.page ?? 1,
      page_size: search.page_size ?? 20,
    },
  );

  const columns: Column<AcademicYear>[] = [
    {
      header: "Année académique",
      cell: (year) => (
        <div className="flex items-center gap-2.5">
          <p className="truncate font-medium">{year.name}</p>
          {year.is_current && <StatusPill tone="success">En cours</StatusPill>}
        </div>
      ),
    },
    { header: "Début", cell: (year) => fmtDate(year.start_date) },
    { header: "Fin", cell: (year) => fmtDate(year.end_date) },
    { header: "Créée le", cell: (year) => fmtDate(year.created_at) },
    {
      header: "Actions",
      className: "w-16 text-right",
      cell: (year) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Actions pour ${year.name}`}>
              <MoreHorizontal className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setTarget({ kind: "edit", year })}>
              Modifier
            </DropdownMenuItem>
            {!year.is_current && (
              <DropdownMenuItem onSelect={() => setAction({ kind: "setCurrent", year })}>
                <CheckCircle2 className="size-4" aria-hidden /> Définir comme année en cours
              </DropdownMenuItem>
            )}
            {!year.is_current && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => setAction({ kind: "delete", year })}
              >
                <Trash2 className="size-4" aria-hidden /> Supprimer
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Années académiques"
        description="Créez les années scolaires et définissez l’année active sur la plateforme."
        actions={
          <Button onClick={() => setTarget({ kind: "create" })}>
            <Plus className="size-4" aria-hidden /> Nouvelle année
          </Button>
        }
      />

      <DataTable
        caption="Liste des années académiques"
        columns={columns}
        rows={data?.items}
        loading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        empty={
          <p className="py-10 text-center text-sm text-muted-foreground">
            Aucune année académique enregistrée.
          </p>
        }
        pagination={
          data
            ? {
                page: data.page,
                pages: data.pages,
                total: data.total,
                pageSize: data.page_size,
                onPage: (page) => setSearch({ page }, false),
                onPageSize: (page_size) => setSearch({ page_size }),
              }
            : undefined
        }
      />

      <Dialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {target?.kind === "edit"
                ? "Modifier l’année académique"
                : "Nouvelle année académique"}
            </DialogTitle>
            <DialogDescription>
              {target?.kind === "edit"
                ? "Mettez à jour le libellé et les dates."
                : "Renseignez le libellé et la période de l’année."}
            </DialogDescription>
          </DialogHeader>
          {target && (
            <AcademicYearForm
              key={target.kind === "edit" ? target.year.id : "new"}
              academicYear={target.kind === "edit" ? target.year : undefined}
              onDone={() => setTarget(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(open) => !open && setAction(null)}
        title={
          action?.kind === "delete"
            ? `Supprimer « ${action.year.name} » ?`
            : action
              ? `Définir « ${action.year.name} » comme année en cours ?`
              : ""
        }
        description={
          action?.kind === "delete"
            ? "Cette action est irréversible si aucune classe n’y est rattachée."
            : "Cette année deviendra la référence active pour toutes les universités."
        }
        confirmLabel={action?.kind === "delete" ? "Supprimer" : "Confirmer"}
        destructive={action?.kind === "delete"}
        onConfirm={async () => {
          if (!action) return;
          if (action.kind === "delete") {
            await remove.mutateAsync(action.year.id);
          } else {
            await setCurrent.mutateAsync(action.year.id);
          }
          setAction(null);
        }}
      />
    </>
  );
}

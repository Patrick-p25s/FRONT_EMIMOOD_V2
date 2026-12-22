import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { SearchInput } from "@/components/emimood/molecules/filters";
import { Field } from "@/components/emimood/molecules/form";
import { PageHeader } from "@/components/emimood/molecules/PageHeader";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/errors";
import { fmtDate } from "@/lib/format";
import type { Subject } from "../../api/types";
import { NeedUniversity } from "../../components/NeedUniversity";
import { useActiveUniversity } from "../../hooks/useActiveUniversity";
import { useAdminList } from "../../hooks/useAdminList";
import { useAdminSearch, useDebouncedQ } from "../../hooks/useAdminSearch";
import { adminKeys } from "../../keys";

type FormTarget = { kind: "create" } | { kind: "edit"; subject: Subject };

function SubjectFormDialog({
  universityId,
  target,
  onClose,
}: {
  universityId: string;
  target: FormTarget | null;
  onClose: () => void;
}) {
  const editing = target?.kind === "edit" ? target.subject : undefined;
  const [name, setName] = useState(editing?.name ?? "");
  const [code, setCode] = useState(editing?.code ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [formError, setFormError] = useState("");
  const client = useQueryClient();

  const save = useMutation({
    mutationFn: () => {
      if (editing) {
        return api<Subject>(`/subjects/${editing.id}`, {
          method: "PATCH",
          body: {
            name: name.trim(),
            description: description.trim() || null,
          },
        });
      }
      return api<Subject>("/subjects/create", {
        method: "POST",
        body: {
          university_id: universityId,
          name: name.trim(),
          ...(code.trim() ? { code: code.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
        },
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminKeys.resource("subjects") });
      toast.success(editing ? "Matière mise à jour" : "Matière créée");
      onClose();
    },
    onError: (err) => setFormError(errorMessage(err)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError("Le nom doit contenir au moins 2 caractères.");
      return;
    }
    setFormError("");
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <Field id="subject-name" label="Nom de la matière">
        <Input
          id="subject-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex. : Base de données"
          required
        />
      </Field>
      {!editing && (
        <Field
          id="subject-code"
          label="Code"
          hint="Facultatif (lettres, chiffres, - ou _)."
        >
          <Input
            id="subject-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Ex. : BDD-L3"
          />
        </Field>
      )}
      <Field id="subject-desc" label="Description" hint="Facultatif.">
        <Textarea
          id="subject-desc"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Enregistrement…" : editing ? "Enregistrer" : "Créer"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AdminSubjectsPage() {
  const { universityId } = useActiveUniversity();
  const [search, setSearch] = useAdminSearch();
  const onQ = useCallback((value: string) => setSearch({ q: value }), [setSearch]);
  const [q, setQ] = useDebouncedQ(search.q, onQ);
  const [target, setTarget] = useState<FormTarget | null>(null);
  const [toDelete, setToDelete] = useState<Subject | null>(null);
  const client = useQueryClient();

  const { data, isLoading, error, refetch } = useAdminList<Subject>(
    "subjects",
    "/subjects/",
    {
      university_id: universityId,
      q: search.q,
      page: search.page ?? 1,
      page_size: search.page_size ?? 20,
    },
    !!universityId,
  );

  const remove = useMutation({
    mutationFn: (id: string) => api(`/subjects/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminKeys.resource("subjects") });
      toast.success("Matière supprimée");
      setToDelete(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const columns: Column<Subject>[] = [
    {
      header: "Matière",
      cell: (s) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{s.name}</p>
          {s.description && (
            <p className="line-clamp-1 text-xs text-muted-foreground">{s.description}</p>
          )}
        </div>
      ),
    },
    { header: "Code", cell: (s) => s.code ?? "—" },
    { header: "Créée le", cell: (s) => fmtDate(s.created_at) },
    {
      header: "Actions",
      className: "w-16 text-right",
      cell: (s) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Actions pour ${s.name}`}>
              <MoreHorizontal className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setTarget({ kind: "edit", subject: s })}>
              Modifier
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setToDelete(s)}
            >
              <Trash2 className="size-4" aria-hidden /> Supprimer
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Matières"
        description="Gérez le catalogue des matières de chaque université."
        actions={
          universityId ? (
            <Button onClick={() => setTarget({ kind: "create" })}>
              <Plus className="size-4" aria-hidden /> Nouvelle matière
            </Button>
          ) : undefined
        }
      />

      {!universityId ? (
        <NeedUniversity action="gérer ses matières" />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-72">
              <SearchInput value={q} onChange={setQ} label="Rechercher une matière" />
            </div>
          </div>

          <DataTable
            caption="Catalogue des matières"
            columns={columns}
            rows={data?.items}
            loading={isLoading}
            error={error}
            onRetry={() => void refetch()}
            empty={
              <p className="py-10 text-center text-sm text-muted-foreground">
                Aucune matière enregistrée pour cette université.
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
                  {target?.kind === "edit" ? "Modifier la matière" : "Nouvelle matière"}
                </DialogTitle>
                <DialogDescription>
                  {target?.kind === "edit"
                    ? "Mettez à jour le nom ou la description."
                    : "Ajoutez une matière au catalogue de l’université sélectionnée."}
                </DialogDescription>
              </DialogHeader>
              {target && (
                <SubjectFormDialog
                  key={target.kind === "edit" ? target.subject.id : "new"}
                  universityId={universityId}
                  target={target}
                  onClose={() => setTarget(null)}
                />
              )}
            </DialogContent>
          </Dialog>

          <ConfirmDialog
            open={toDelete !== null}
            onOpenChange={(open) => !open && setToDelete(null)}
            title={`Supprimer « ${toDelete?.name ?? ""} » ?`}
            description="Impossible si des classes utilisent encore cette matière."
            confirmLabel="Supprimer"
            destructive
            onConfirm={async () => {
              if (!toDelete) return;
              await remove.mutateAsync(toDelete.id);
            }}
          />
        </>
      )}
    </>
  );
}

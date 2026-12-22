import { useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { StatusPill } from "@/components/emimood/atoms/StatusPill";
import { SearchInput, SimpleSelect } from "@/components/emimood/molecules/filters";
import { PageHeader } from "@/components/emimood/molecules/PageHeader";
import { StatusBadge } from "@/components/emimood/molecules/StatusBadge";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api/client";
import { roleLabels, useAuth, type Role } from "@/lib/auth";
import type { Statut } from "@/lib/domain";
import { errorMessage } from "@/lib/errors";
import { fmtDate } from "@/lib/format";
import type { AdminUser, Classe } from "../../api/types";
import { useActiveUniversity } from "../../hooks/useActiveUniversity";
import { useAdminSearch, useDebouncedQ } from "../../hooks/useAdminSearch";
import { adminKeys } from "../../keys";
import { readItems } from "../../lib/payload";
import { STATUT_OPTIONS, TRANSITIONS } from "../../lib/statut";

const ROLE_OPTIONS = [
  { value: "student", label: "Étudiants" },
  { value: "teacher", label: "Enseignants" },
  { value: "moderator", label: "Modérateurs" },
  { value: "super_admin", label: "Super admins" },
];

type StatutChange = { user: AdminUser; statut: Statut; label: string; destructive: boolean };

export function UsersTable({ universityId }: { universityId?: string | undefined }) {
  const { user: me } = useAuth();
  const [search, setSearch] = useAdminSearch();
  const onQ = useCallback((value: string) => setSearch({ q: value }, false), [setSearch]);
  const [q, setQ] = useDebouncedQ(search.q, onQ);
  const [roleFilter, setRoleFilter] = useState("");
  const [statutFilter, setStatutFilter] = useState("");
  const [change, setChange] = useState<StatutChange | null>(null);
  const [assigning, setAssigning] = useState<AdminUser | null>(null);
  const [selectedClassId, setSelectedClassId] = useState("");
  const client = useQueryClient();

  const users = useQuery({
    queryKey: adminKeys.list("users", {
      universityId: universityId ?? "",
      role: roleFilter,
      statut: statutFilter,
      q: search.q ?? "",
    }),
    queryFn: async () =>
      readItems<AdminUser>(
        await api<unknown>("/users/", {
          query: {
            ...(universityId ? { university_id: universityId } : {}),
            ...(roleFilter ? { role: roleFilter } : {}),
            ...(statutFilter ? { statut: statutFilter } : {}),
            ...(search.q ? { q: search.q } : {}),
            skip: "0",
            limit: "100",
          },
        }),
      ),
  });

  const classes = useQuery({
    queryKey: adminKeys.list("classes", {
      university_id: assigning?.university_id ?? universityId ?? "",
      assign: true,
    }),
    enabled: assigning !== null,
    queryFn: async () =>
      readItems<Classe>(
        await api<unknown>("/classes/", {
          query: {
            ...(assigning?.university_id
              ? { university_id: assigning.university_id }
              : universityId
                ? { university_id: universityId }
                : {}),
            page: "1",
            page_size: "100",
          },
        }),
      ),
  });

  const setStatut = useMutation({
    mutationFn: (v: { id: string; statut: Statut }) =>
      api<AdminUser>(`/users/${v.id}/statut`, {
        method: "PATCH",
        body: { statut: v.statut },
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminKeys.resource("users") });
      toast.success("Statut utilisateur mis à jour");
      setChange(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const assignClass = useMutation({
    mutationFn: (v: { id: string; classe_id: string }) =>
      api<AdminUser>(`/users/${v.id}/classe`, {
        method: "PATCH",
        body: { classe_id: v.classe_id },
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: adminKeys.resource("users") });
      toast.success("Classe mise à jour");
      setAssigning(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const fullName = (u: AdminUser) => `${u.first_name} ${u.last_name}`.trim() || u.email;

  const columns: Column<AdminUser>[] = [
    {
      header: "Utilisateur",
      cell: (u) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{fullName(u)}</p>
          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
        </div>
      ),
    },
    {
      header: "Rôle",
      cell: (u) => (
        <StatusPill tone={u.role === "super_admin" ? "info" : u.role === "teacher" ? "success" : "muted"}>
          {roleLabels[u.role as Role] ?? u.role}
        </StatusPill>
      ),
    },
    { header: "Statut", cell: (u) => <StatusBadge statut={u.statut} /> },
    { header: "Inscrit le", cell: (u) => fmtDate(u.created_at) },
    {
      header: "Actions",
      className: "w-16 text-right",
      cell: (u) => {
        const isSelf = me?.id === u.id;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Actions pour ${fullName(u)}`}>
                <MoreHorizontal className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {u.role === "student" && (
                <>
                  <DropdownMenuItem
                    onSelect={() => {
                      setAssigning(u);
                      setSelectedClassId(u.classe_id ?? "");
                    }}
                  >
                    <ArrowRightLeft className="size-4" aria-hidden /> Changer de classe
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              {isSelf ? (
                <DropdownMenuItem disabled>Votre compte</DropdownMenuItem>
              ) : (
                TRANSITIONS[u.statut].map((transition) => (
                  <DropdownMenuItem
                    key={transition.statut}
                    onSelect={() => setChange({ user: u, ...transition })}
                  >
                    {transition.label}
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <SearchInput value={q} onChange={setQ} label="Rechercher un utilisateur" />
        </div>
        <div className="w-full sm:w-44">
          <SimpleSelect
            id="users-role"
            placeholder="Rôle"
            value={roleFilter}
            onChange={(v) => setRoleFilter(v ?? "")}
            options={ROLE_OPTIONS}
            allLabel="Tous les rôles"
          />
        </div>
        <div className="w-full sm:w-44">
          <SimpleSelect
            id="users-statut"
            placeholder="Statut"
            value={statutFilter}
            onChange={(v) => setStatutFilter(v ?? "")}
            options={STATUT_OPTIONS}
            allLabel="Tous les statuts"
          />
        </div>
      </div>

      <DataTable
        caption="Liste des utilisateurs"
        columns={columns}
        rows={users.data}
        loading={users.isLoading}
        error={users.error}
        onRetry={() => void users.refetch()}
        empty={
          <p className="py-10 text-center text-sm text-muted-foreground">
            Aucun utilisateur trouvé.
          </p>
        }
      />

      <ConfirmDialog
        open={change !== null}
        onOpenChange={(open) => !open && setChange(null)}
        title={change ? `${change.label} « ${fullName(change.user)} » ?` : ""}
        description="Si le compte est suspendu ou désactivé, toutes ses sessions actives seront immédiatement coupées."
        confirmLabel={change?.label ?? "Confirmer"}
        destructive={change?.destructive === true}
        onConfirm={async () => {
          if (!change) return;
          await setStatut.mutateAsync({ id: change.user.id, statut: change.statut });
        }}
      />

      <Dialog open={assigning !== null} onOpenChange={(open) => !open && setAssigning(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Affecter une classe à {assigning ? fullName(assigning) : ""}
            </DialogTitle>
            <DialogDescription>
              Choisissez la nouvelle classe active de cet étudiant.
            </DialogDescription>
          </DialogHeader>
          <select
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            aria-label="Classe"
          >
            <option value="">Choisir une classe…</option>
            {(classes.data ?? [])
              .filter((c) => c.statut === "active")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
          </select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssigning(null)}>
              Annuler
            </Button>
            <Button
              disabled={!selectedClassId || assignClass.isPending}
              onClick={() => {
                if (!assigning || !selectedClassId) return;
                assignClass.mutate({ id: assigning.id, classe_id: selectedClassId });
              }}
            >
              {assignClass.isPending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminUsersPage() {
  const { universityId } = useActiveUniversity();
  return (
    <>
      <PageHeader
        title="Utilisateurs"
        description="Consultez, suspendez ou réaffectez les comptes étudiants, enseignants et modérateurs."
      />
      <UsersTable universityId={universityId || undefined} />
    </>
  );
}

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Download, ExternalLink, FileText } from "lucide-react";
import { toast } from "sonner";
import { StatusPill } from "@/components/emimood/atoms/StatusPill";
import { Heading } from "@/components/emimood/molecules/Heading";
import { ErrorState } from "@/components/emimood/molecules/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import { downloadFile } from "@/lib/api/download";
import { errorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/files";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Page<T> = { items: T[]; total: number; page: number; page_size: number; pages: number };
type ResourceOut = {
  id: string;
  title: string;
  description: string | null;
  kind: "file" | "link";
  media: string;
  file_name: string | null;
  file_size: number | null;
  url: string | null;
  download_path: string | null;
  origin: "official" | "community";
  owner: { id: string; name: string } | null;
  subject: { id: string; name: string } | null;
  saved: boolean;
  created_at: string;
};

type Filter = "all" | "official" | "community" | "saved";

export function ResourcesPage() {
  const client = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const resources = useQuery({
    queryKey: ["resources", filter, q.trim()],
    queryFn: () =>
      api<Page<ResourceOut>>("/resources", {
        query: {
          page: "1",
          page_size: "50",
          ...(filter === "official" || filter === "community" ? { origin: filter } : {}),
          ...(filter === "saved" ? { saved: "true" } : {}),
          ...(q.trim() ? { q: q.trim() } : {}),
        },
      }),
  });

  const toggleSave = useMutation({
    mutationFn: (r: ResourceOut) =>
      api<{ saved: boolean }>(`/resources/${r.id}/save`, {
        method: r.saved ? "DELETE" : "PUT",
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["resources"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onDownload = async (r: ResourceOut) => {
    if (!r.download_path) return;
    setDownloadingId(r.id);
    try {
      await downloadFile(r.download_path, r.file_name ?? r.title);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDownloadingId(null);
    }
  };

  const items = resources.data?.items ?? [];

  return (
    <div className="page">
      <Heading
        title="Ressources"
        subtitle="Retrouvez les documents officiels, partages d’étudiants et vos enregistrements."
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Toutes"],
              ["official", "Officielles"],
              ["community", "Étudiants"],
              ["saved", "Enregistrées"],
            ] as [Filter, string][]
          ).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={filter === key ? "default" : "outline"}
              onClick={() => setFilter(key)}
            >
              {label}
            </Button>
          ))}
        </div>
        <Input
          className="w-full sm:ml-auto sm:w-72"
          placeholder="Filtrer par titre…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {resources.error ? (
        <ErrorState error={resources.error} onRetry={() => void resources.refetch()} />
      ) : resources.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : items.length === 0 ? (
        <div className="empty">
          <FileText className="mx-auto mb-3" />
          <p>Aucune ressource trouvée.</p>
        </div>
      ) : (
        <div className="document-list">
          {items.map((r) => (
            <div key={r.id} className="document-row flex-wrap">
              <FileText className="shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate">{r.title}</h2>
                  <StatusPill tone={r.origin === "official" ? "success" : "muted"}>
                    {r.origin === "official" ? "Officiel" : "Étudiant"}
                  </StatusPill>
                </div>
                <p className="small">
                  {r.owner?.name ?? "Campus"}
                  {r.subject ? ` · ${r.subject.name}` : ""} · {fmtDate(r.created_at)}
                  {r.file_size ? ` · ${formatBytes(r.file_size)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={r.saved ? "Retirer" : "Enregistrer"}
                  onClick={() => toggleSave.mutate(r)}
                  className={cn(r.saved && "text-primary")}
                >
                  <Bookmark className={cn("size-4", r.saved && "fill-current")} />
                </Button>
                {r.kind === "link" && r.url ? (
                  <Button variant="outline" size="sm" asChild>
                    <a href={r.url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-4" /> Ouvrir
                    </a>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloadingId === r.id}
                    onClick={() => void onDownload(r)}
                  >
                    <Download className="size-4" />
                    {downloadingId === r.id ? "Téléchargement…" : "Télécharger"}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

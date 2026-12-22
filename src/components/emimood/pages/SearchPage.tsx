import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, FileText, Search } from "lucide-react";
import { Avatar } from "@/components/emimood/atoms/Avatar";
import { BookIcon } from "@/components/emimood/atoms/BookIcon";
import { Heading } from "@/components/emimood/molecules/Heading";
import { ErrorState } from "@/components/emimood/molecules/states";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import { roleLabels, type Role } from "@/lib/auth";
import { initials } from "@/lib/format";

type SearchGroup<T> = { total: number; items: T[] };
type SearchOut = {
  query: string;
  courses: SearchGroup<{
    course_id: string;
    class_subject_id: string;
    title: string;
    subject_name: string;
    subject_code: string | null;
  }>;
  resources: SearchGroup<{
    publication_id: string;
    document_id: string;
    title: string | null;
    file_name: string | null;
    author_name: string;
    subject_name: string | null;
  }>;
  people: SearchGroup<{
    id: string;
    name: string;
    role: Role;
    avatar_url: string | null;
  }>;
};

export function SearchPage({ q }: { q: string }) {
  const [query, setQuery] = useState(q);
  useEffect(() => {
    setQuery(q);
  }, [q]);

  const term = query.trim();
  const results = useQuery({
    queryKey: ["search", term],
    enabled: term.length >= 2,
    queryFn: () => api<SearchOut>("/search", { query: { q: term, limit: "10" } }),
  });

  return (
    <div className="page">
      <Heading
        title="Recherche"
        subtitle="Trouvez un cours, une ressource ou une personne de votre université."
      />
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Rechercher dans EMIMood (min. 2 caractères)…"
        aria-label="Recherche"
        className="mb-6 max-w-lg"
      />

      {term.length < 2 ? (
        <div className="empty">
          <Search className="mx-auto mb-4" />
          <p>Tapez au moins 2 caractères pour lancer la recherche.</p>
        </div>
      ) : results.error ? (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      ) : results.isLoading || !results.data ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <>
          <h2 className="mb-4 text-lg font-semibold">
            Cours · {results.data.courses.total}
          </h2>
          <div className="document-list mb-6">
            {results.data.courses.items.map((c) => (
              <Link
                key={c.course_id}
                to="/cours"
                className="document-row text-foreground no-underline"
              >
                <BookIcon />
                <div>
                  <h2>{c.title}</h2>
                  <p className="small">
                    {c.subject_name}
                    {c.subject_code ? ` · ${c.subject_code}` : ""}
                  </p>
                </div>
                <ArrowRight size={17} className="ml-auto" />
              </Link>
            ))}
            {results.data.courses.items.length === 0 && (
              <p className="empty">Aucun cours trouvé.</p>
            )}
          </div>

          <h2 className="mb-4 text-lg font-semibold">
            Ressources · {results.data.resources.total}
          </h2>
          <div className="document-list mb-6">
            {results.data.resources.items.map((r) => (
              <Link
                to="/ressources"
                key={r.document_id}
                className="document-row text-foreground no-underline"
              >
                <FileText />
                <div>
                  <h2>{r.title ?? r.file_name ?? "Ressource"}</h2>
                  <p className="small">
                    {r.author_name}
                    {r.subject_name ? ` · ${r.subject_name}` : ""}
                  </p>
                </div>
                <ArrowRight size={17} className="ml-auto" />
              </Link>
            ))}
            {results.data.resources.items.length === 0 && (
              <p className="empty">Aucune ressource trouvée.</p>
            )}
          </div>

          <h2 className="mb-4 text-lg font-semibold">
            Personnes · {results.data.people.total}
          </h2>
          <div className="document-list">
            {results.data.people.items.map((p) => (
              <Link
                to="/messages"
                key={p.id}
                className="document-row text-foreground no-underline"
              >
                <Avatar initials={initials(p.name)} />
                <div>
                  <h2 className="text-sm font-semibold">{p.name}</h2>
                  <p className="small">{roleLabels[p.role]}</p>
                </div>
                <ArrowRight size={17} className="ml-auto" />
              </Link>
            ))}
            {results.data.people.items.length === 0 && (
              <p className="empty">Aucune personne trouvée.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

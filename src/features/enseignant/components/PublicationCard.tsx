// components/PublicationCard.tsx
import { useEffect, useState } from "react";
import {
  Bookmark,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { StatusPill } from "@/components/emimood/atoms/StatusPill";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { downloadFile } from "@/lib/api/download";
import { errorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/files";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Publication } from "../api/types";
import {
  useLikeMutation,
  usePublicationMutations,
  useSaveMutation,
  useSignalMutation,
} from "../hooks/usePublicationMutations";
import { PUB_TYPES, ROLE_LABEL } from "../lib/meta";
import { CommentsSection } from "./CommentsSection";

type PublicationCardProps = { publication: Publication; onEdit: () => void; onDelete: () => void };

export function PublicationCard({ publication, onEdit, onDelete }: PublicationCardProps) {
  const { user } = useAuth();
  const canModerate = user?.role === "moderator" || user?.role === "super_admin";
  const meta = PUB_TYPES[publication.publication_type];
  const { setStatus } = usePublicationMutations();
  const likeMutation = useLikeMutation();
  const saveMutation = useSaveMutation();
  const signalMutation = useSignalMutation();

  const [like, setLike] = useState({
    liked: publication.liked_by_me,
    count: publication.likes_count,
  });
  const [save, setSave] = useState({
    saved: publication.saved_by_me,
    count: publication.saves_count,
  });
  const [signal, setSignal] = useState({
    signaled: publication.signaled_by_me,
    count: publication.signals_count,
  });
  const [commentsCount, setCommentsCount] = useState(publication.comments_count);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setLike({ liked: publication.liked_by_me, count: publication.likes_count });
  }, [publication.liked_by_me, publication.likes_count]);

  useEffect(() => {
    setSave({ saved: publication.saved_by_me, count: publication.saves_count });
  }, [publication.saved_by_me, publication.saves_count]);

  useEffect(() => {
    setSignal({ signaled: publication.signaled_by_me, count: publication.signals_count });
  }, [publication.signaled_by_me, publication.signals_count]);

  useEffect(() => {
    setCommentsCount(publication.comments_count);
  }, [publication.comments_count]);

  const hidden = publication.status === "hidden";
  const document = publication.document;

  const download = async () => {
    if (!document) return;
    setDownloading(true);
    try {
      await downloadFile(
        document.download_path ?? `/documents/${document.id}/download`,
        document.file_name ?? "document",
      );
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  const toggleLike = () => {
    const previous = like;
    setLike({ liked: !previous.liked, count: previous.count + (previous.liked ? -1 : 1) });
    likeMutation.mutate(
      { id: publication.id, liked: previous.liked },
      {
        onSuccess: (result) => setLike({ liked: result.liked, count: result.likes_count }),
        onError: () => setLike(previous),
      },
    );
  };

  const toggleSave = () => {
    const previous = save;
    setSave({ saved: !previous.saved, count: previous.count + (previous.saved ? -1 : 1) });
    saveMutation.mutate(
      { id: publication.id, saved: previous.saved },
      {
        onSuccess: (result) => setSave({ saved: result.saved, count: result.saves_count }),
        onError: () => setSave(previous),
      },
    );
  };

  const toggleSignal = () => {
    const previous = signal;
    setSignal({
      signaled: !previous.signaled,
      count: previous.count + (previous.signaled ? -1 : 1),
    });
    signalMutation.mutate(
      { id: publication.id, signaled: previous.signaled },
      {
        onSuccess: (result) => {
          setSignal({ signaled: result.signaled, count: result.signals_count });
          toast.success(result.signaled ? "Publication signalée à la modération." : "Signalement retiré.");
        },
        onError: () => setSignal(previous),
      },
    );
  };

  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-4 shadow-(--shadow) transition-shadow hover:shadow-md",
        hidden && "opacity-75",
      )}
    >
      <header className="flex items-start gap-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary"
          aria-hidden
        >
          {publication.author.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{publication.author.name}</p>
          <p className="text-xs text-muted-foreground">
            {ROLE_LABEL[publication.author.role]} · {fmtDateTime(publication.created_at)} ·{" "}
            {publication.visibility === "class" ? "Ma classe" : "Toute l’université"}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {canModerate && signal.count > 0 && (
            <StatusPill tone="warning">{signal.count} signalement{signal.count > 1 ? "s" : ""}</StatusPill>
          )}
          {hidden && <StatusPill tone="muted">Masquée</StatusPill>}
          <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
        </div>
      </header>

      <div className="mt-3 grid gap-2">
        {publication.title && <h3 className="text-base font-bold">{publication.title}</h3>}
        <p className="whitespace-pre-line text-sm">{publication.content}</p>

        {publication.event_at && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <span className="font-medium">{fmtDateTime(publication.event_at)}</span>
            {publication.event_location && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <MapPin className="size-3.5" aria-hidden /> {publication.event_location}
              </span>
            )}
          </p>
        )}

        {document?.kind === "link" && document.url && (
          <a
            href={document.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1.5 text-sm text-primary no-underline hover:underline"
          >
            <ExternalLink className="size-4" aria-hidden /> Ouvrir le lien
          </a>
        )}
        {document?.kind === "file" && (
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            disabled={downloading}
            onClick={() => void download()}
          >
            <Download className="size-4" aria-hidden />
            {downloading ? "Téléchargement…" : (document.file_name ?? "Télécharger")}
            {document.file_size ? (
              <span className="text-muted-foreground">· {formatBytes(document.file_size)}</span>
            ) : null}
          </Button>
        )}
      </div>

      <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={like.liked}
            onClick={toggleLike}
            className={cn(like.liked && "text-primary")}
          >
            <Heart className={cn("size-4", like.liked && "fill-current")} aria-hidden />{" "}
            {like.count}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={commentsOpen}
            onClick={() => setCommentsOpen((open) => !open)}
          >
            <MessageCircle className="size-4" aria-hidden /> {commentsCount}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={save.saved}
            aria-label={save.saved ? "Retirer des enregistrements" : "Enregistrer la publication"}
            onClick={toggleSave}
            className={cn(save.saved && "text-primary")}
          >
            <Bookmark className={cn("size-4", save.saved && "fill-current")} aria-hidden />{" "}
            <span className="hidden sm:inline">{save.count}</span>
          </Button>
          {!publication.is_mine && (
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={signal.signaled}
              aria-label={signal.signaled ? "Retirer le signalement" : "Signaler cette publication"}
              onClick={toggleSignal}
              className={cn(signal.signaled && "text-destructive")}
            >
              <Flag className={cn("size-4", signal.signaled && "fill-current")} aria-hidden />
            </Button>
          )}
        </div>

        {(publication.is_mine || canModerate) && (
          <div className="flex">
            {publication.is_mine && (
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Modifier la publication"
                onClick={onEdit}
              >
                <Pencil className="size-4" aria-hidden />
              </Button>
            )}
            {canModerate && (
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={hidden ? "Afficher la publication" : "Masquer la publication"}
                disabled={setStatus.isPending}
                onClick={() =>
                  setStatus.mutate({ id: publication.id, status: hidden ? "published" : "hidden" })
                }
              >
                {hidden ? (
                  <Eye className="size-4" aria-hidden />
                ) : (
                  <EyeOff className="size-4" aria-hidden />
                )}
              </Button>
            )}
            {(publication.is_mine || canModerate) && (
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-destructive hover:text-destructive"
                aria-label="Supprimer la publication"
                onClick={onDelete}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            )}
          </div>
        )}
      </footer>

      {commentsOpen && (
        <CommentsSection
          publicationId={publication.id}
          onAdded={() => setCommentsCount((count) => count + 1)}
        />
      )}
    </article>
  );
}

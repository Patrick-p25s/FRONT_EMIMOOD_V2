// components/CommentsSection.tsx
import { useMemo, useState } from "react";
import { CornerDownRight, Pencil, Send, Trash2, X } from "lucide-react";
import { ErrorState } from "@/components/emimood/molecules/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { fmtDateTime } from "@/lib/format";
import type { PublicationComment } from "../api/types";
import {
  useAddComment,
  useDeleteComment,
  useUpdateComment,
} from "../hooks/usePublicationMutations";
import { useComments } from "../hooks/usePublications";

export function CommentsSection({
  publicationId,
  onAdded,
}: {
  publicationId: string;
  onAdded?: () => void;
}) {
  const comments = useComments(publicationId, true);
  const add = useAddComment(publicationId);
  const update = useUpdateComment(publicationId);
  const remove = useDeleteComment(publicationId);

  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<PublicationComment | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const { roots, repliesByParent } = useMemo(() => {
    const list = comments.data ?? [];
    const byParent = new Map<string, PublicationComment[]>();
    const top: PublicationComment[] = [];
    for (const c of list) {
      if (c.parent_id) {
        const arr = byParent.get(c.parent_id) ?? [];
        arr.push(c);
        byParent.set(c.parent_id, arr);
      } else {
        top.push(c);
      }
    }
    return { roots: top, repliesByParent: byParent };
  }, [comments.data]);

  const submit = async () => {
    const content = text.trim();
    if (!content) return;
    try {
      await add.mutateAsync({ content, parentId: replyTo?.id ?? null });
      setText("");
      setReplyTo(null);
      onAdded?.();
    } catch {
      // message déjà affiché par la mutation
    }
  };

  const saveEdit = async (commentId: string) => {
    const content = editingText.trim();
    if (!content) return;
    try {
      await update.mutateAsync({ commentId, content });
      setEditingId(null);
      setEditingText("");
    } catch {
      // message déjà affiché par la mutation
    }
  };

  const renderComment = (comment: PublicationComment, isReply = false) => {
    const isEditing = editingId === comment.id;
    return (
      <li
        key={comment.id}
        className={
          isReply
            ? "ml-6 rounded-lg border-l-2 border-primary/30 bg-muted/40 px-3 py-2 text-sm"
            : "rounded-lg bg-muted/50 px-3 py-2 text-sm"
        }
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{comment.author.name}</span> ·{" "}
            {fmtDateTime(comment.created_at)}
          </p>
          <div className="flex shrink-0 items-center gap-0.5">
            {!isReply && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs text-muted-foreground"
                onClick={() => setReplyTo(comment)}
              >
                <CornerDownRight className="mr-1 size-3" aria-hidden /> Répondre
              </Button>
            )}
            {comment.is_mine && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  aria-label="Modifier le commentaire"
                  onClick={() => {
                    setEditingId(comment.id);
                    setEditingText(comment.content);
                  }}
                >
                  <Pencil className="size-3" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6 text-destructive hover:text-destructive"
                  aria-label="Supprimer le commentaire"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(comment.id)}
                >
                  <Trash2 className="size-3" aria-hidden />
                </Button>
              </>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className="mt-2 grid gap-2">
            <Textarea
              rows={2}
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              aria-label="Modifier le commentaire"
            />
            <div className="flex justify-end gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditingId(null);
                  setEditingText("");
                }}
              >
                Annuler
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={update.isPending || editingText.trim() === ""}
                onClick={() => void saveEdit(comment.id)}
              >
                Enregistrer
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1 whitespace-pre-line">{comment.content}</p>
        )}
      </li>
    );
  };

  return (
    <div className="mt-3 grid gap-3 border-t pt-3">
      {comments.error ? (
        <ErrorState error={comments.error} onRetry={() => void comments.refetch()} />
      ) : comments.isLoading ? (
        <Skeleton className="h-12 w-full" />
      ) : roots.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun commentaire. Soyez le premier.</p>
      ) : (
        <ul className="grid gap-2">
          {roots.map((comment) => (
            <div key={comment.id} className="grid gap-1.5">
              {renderComment(comment)}
              {(repliesByParent.get(comment.id) ?? []).map((reply) => renderComment(reply, true))}
            </div>
          ))}
        </ul>
      )}

      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {replyTo && (
          <div className="flex items-center justify-between rounded-md bg-primary/10 px-2.5 py-1 text-xs text-primary">
            <span>
              Réponse à <strong>{replyTo.author.name}</strong>
            </span>
            <button
              type="button"
              aria-label="Annuler la réponse"
              onClick={() => setReplyTo(null)}
              className="rounded p-0.5 hover:bg-primary/15"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            rows={2}
            placeholder={
              replyTo ? `Répondre à ${replyTo.author.name}…` : "Écrire un commentaire…"
            }
            aria-label="Votre commentaire"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                void submit();
              }
            }}
          />
          <Button type="submit" disabled={add.isPending || text.trim() === ""}>
            <Send className="size-4" aria-hidden />
            <span className="hidden sm:inline">Commenter</span>
          </Button>
        </div>
      </form>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  MessageSquarePlus,
  Pencil,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/emimood/atoms/Avatar";
import { PageHeader } from "@/components/emimood/molecules/PageHeader";
import { ErrorState } from "@/components/emimood/molecules/states";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/client";
import { roleLabels, type Role } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { fmtDateTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

type Page<T> = { items: T[]; total: number; page: number; page_size: number; pages: number };
type UserBrief = { id: string; name: string; role: Role; avatar_url: string | null };
type MessageOut = {
  id: string;
  conversation_id: string;
  sender: UserBrief;
  content: string | null;
  deleted: boolean;
  edited_at: string | null;
  created_at: string;
  is_mine: boolean;
};
type MessagePageOut = { items: MessageOut[]; has_more: boolean };
type LastMessageOut = {
  id: string;
  sender_name: string;
  content: string | null;
  deleted: boolean;
  created_at: string;
};
type ConversationOut = {
  id: string;
  conversation_type: "private" | "group";
  name: string | null;
  other_user: UserBrief | null;
  unread_count: number;
  last_message: LastMessageOut | null;
  last_activity_at: string;
};
type PersonHit = { id: string; name: string; role: Role; avatar_url: string | null };

export function MessagingView({
  title = "Messagerie",
  description = "Échangez avec vos enseignants, camarades et groupes de classe.",
}: {
  title?: string;
  description?: string;
}) {
  const client = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [peopleQ, setPeopleQ] = useState("");
  const [groupMode, setGroupMode] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const conversations = useQuery({
    queryKey: ["messaging", "conversations"],
    queryFn: () =>
      api<Page<ConversationOut>>("/conversations", {
        query: { page: "1", page_size: "50" },
      }),
    refetchInterval: 15_000,
  });

  const convList = conversations.data?.items ?? [];
  const activeConv = convList.find((c) => c.id === activeId) ?? null;

  const messages = useQuery({
    queryKey: ["messaging", "messages", activeId],
    enabled: !!activeId,
    queryFn: () =>
      api<MessagePageOut>(`/conversations/${activeId}/messages`, {
        query: { limit: "50" },
      }),
    refetchInterval: 10_000,
  });

  const peopleSearch = useQuery({
    queryKey: ["messaging", "people", peopleQ],
    enabled: newOpen && peopleQ.trim().length >= 2,
    queryFn: () =>
      api<Page<PersonHit>>("/search/people", {
        query: { q: peopleQ.trim(), page: "1", page_size: "20" },
      }),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api(`/conversations/${id}/read`, { method: "POST" }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["messaging", "conversations"] });
      void client.invalidateQueries({ queryKey: ["messaging", "unread"] });
    },
  });

  useEffect(() => {
    if (activeConv && activeConv.unread_count > 0) {
      markRead.mutate(activeConv.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConv?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.data?.items.length, activeId]);

  const sendMessage = useMutation({
    mutationFn: (v: { conversationId: string; content: string }) =>
      api<MessageOut>(`/conversations/${v.conversationId}/messages`, {
        method: "POST",
        body: { content: v.content },
      }),
    onSuccess: async () => {
      setDraft("");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["messaging", "messages", activeId] }),
        client.invalidateQueries({ queryKey: ["messaging", "conversations"] }),
      ]);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMessage = useMutation({
    mutationFn: (v: { id: string; content: string }) =>
      api<MessageOut>(`/messages/${v.id}`, {
        method: "PATCH",
        body: { content: v.content },
      }),
    onSuccess: async () => {
      setEditingId(null);
      setEditingText("");
      await client.invalidateQueries({ queryKey: ["messaging", "messages", activeId] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const deleteMessage = useMutation({
    mutationFn: (id: string) => api(`/messages/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["messaging", "messages", activeId] }),
        client.invalidateQueries({ queryKey: ["messaging", "conversations"] }),
      ]);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const openPrivate = useMutation({
    mutationFn: (userId: string) =>
      api<ConversationOut>("/conversations/private", {
        method: "POST",
        body: { user_id: userId },
      }),
    onSuccess: async (conv) => {
      await client.invalidateQueries({ queryKey: ["messaging", "conversations"] });
      setActiveId(conv.id);
      setNewOpen(false);
      setPeopleQ("");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const createGroup = useMutation({
    mutationFn: () =>
      api<ConversationOut>("/conversations/groups", {
        method: "POST",
        body: { name: groupName.trim(), member_ids: pickedIds },
      }),
    onSuccess: async (conv) => {
      await client.invalidateQueries({ queryKey: ["messaging", "conversations"] });
      setActiveId(conv.id);
      setNewOpen(false);
      setGroupMode(false);
      setGroupName("");
      setPickedIds([]);
      setPeopleQ("");
      toast.success("Groupe créé");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submitMessage = () => {
    if (!activeId || !draft.trim()) return;
    sendMessage.mutate({ conversationId: activeId, content: draft.trim() });
  };

  return (
    <div className="grid gap-4">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button onClick={() => setNewOpen(true)}>
            <MessageSquarePlus className="size-4" aria-hidden /> Nouvelle discussion
          </Button>
        }
      />

      <div className="grid min-h-[540px] overflow-hidden rounded-xl border bg-card shadow-(--shadow) md:grid-cols-[300px_1fr]">
        {/* Liste des conversations */}
        <aside
          className={cn(
            "flex flex-col border-r",
            activeId ? "hidden md:flex" : "flex",
          )}
        >
          <div className="border-b px-4 py-3 text-sm font-semibold">
            Conversations ({convList.length})
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversations.error ? (
              <div className="p-4">
                <ErrorState
                  error={conversations.error}
                  onRetry={() => void conversations.refetch()}
                />
              </div>
            ) : conversations.isLoading ? (
              <div className="grid gap-2 p-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : convList.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Aucune conversation. Cliquez sur « Nouvelle discussion » pour commencer.
              </p>
            ) : (
              <ul>
                {convList.map((conv) => {
                  const label = conv.name ?? conv.other_user?.name ?? "Discussion";
                  const selected = conv.id === activeId;
                  return (
                    <li key={conv.id}>
                      <button
                        type="button"
                        onClick={() => setActiveId(conv.id)}
                        className={cn(
                          "flex w-full items-start gap-3 border-b px-4 py-3 text-left transition-colors hover:bg-muted/60",
                          selected && "bg-primary/10",
                        )}
                      >
                        <Avatar
                          initials={initials(label)}
                          warm={conv.conversation_type === "group"}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold">{label}</span>
                            {conv.unread_count > 0 && (
                              <span className="rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-primary-foreground">
                                {conv.unread_count}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {conv.last_message
                              ? conv.last_message.deleted
                                ? "Message supprimé"
                                : `${conv.last_message.sender_name}: ${conv.last_message.content ?? ""}`
                              : "Aucun message"}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Fil de messages */}
        <section
          className={cn(
            "flex min-h-[540px] flex-col",
            !activeId ? "hidden md:flex" : "flex",
          )}
        >
          {!activeId ? (
            <div className="grid flex-1 place-items-center p-8 text-center text-sm text-muted-foreground">
              Sélectionnez une conversation ou créez-en une nouvelle.
            </div>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b px-4 py-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Retour aux conversations"
                  onClick={() => setActiveId(null)}
                >
                  <ArrowLeft className="size-4" aria-hidden />
                </Button>
                <Avatar
                  initials={initials(activeConv?.name ?? activeConv?.other_user?.name ?? "?")}
                  warm={activeConv?.conversation_type === "group"}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {activeConv?.name ?? activeConv?.other_user?.name ?? "Discussion"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activeConv?.conversation_type === "group"
                      ? "Groupe"
                      : activeConv?.other_user
                        ? roleLabels[activeConv.other_user.role]
                        : ""}
                  </p>
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.error ? (
                  <ErrorState
                    error={messages.error}
                    onRetry={() => void messages.refetch()}
                  />
                ) : messages.isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : (messages.data?.items ?? []).length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    Aucun message pour le moment. Envoyez le premier !
                  </p>
                ) : (
                  (messages.data?.items ?? []).map((msg) => {
                    const isEditing = editingId === msg.id;
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "group flex flex-col gap-1",
                          msg.is_mine ? "items-end" : "items-start",
                        )}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {msg.is_mine ? "Vous" : msg.sender.name}
                          </span>
                          <span>· {fmtDateTime(msg.created_at)}</span>
                          {msg.edited_at && <span>(modifié)</span>}
                        </div>

                        <div
                          className={cn(
                            "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-xs",
                            msg.is_mine
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-foreground",
                            msg.deleted && "italic opacity-65",
                          )}
                        >
                          {isEditing ? (
                            <div className="grid gap-2">
                              <Textarea
                                rows={2}
                                value={editingText}
                                onChange={(e) => setEditingText(e.target.value)}
                                className="bg-background text-foreground"
                              />
                              <div className="flex justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setEditingId(null)}
                                >
                                  Annuler
                                </Button>
                                <Button
                                  size="sm"
                                  disabled={!editingText.trim() || editMessage.isPending}
                                  onClick={() =>
                                    editMessage.mutate({
                                      id: msg.id,
                                      content: editingText.trim(),
                                    })
                                  }
                                >
                                  OK
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p className="whitespace-pre-line break-words">
                              {msg.deleted ? "Message supprimé" : msg.content}
                            </p>
                          )}
                        </div>

                        {msg.is_mine && !msg.deleted && !isEditing && (
                          <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6"
                              aria-label="Modifier"
                              onClick={() => {
                                setEditingId(msg.id);
                                setEditingText(msg.content ?? "");
                              }}
                            >
                              <Pencil className="size-3" aria-hidden />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6 text-destructive hover:text-destructive"
                              aria-label="Supprimer"
                              onClick={() => deleteMessage.mutate(msg.id)}
                            >
                              <Trash2 className="size-3" aria-hidden />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form
                className="flex items-end gap-2 border-t p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitMessage();
                }}
              >
                <Textarea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Écrire un message…"
                  aria-label="Votre message"
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      submitMessage();
                    }
                  }}
                />
                <Button
                  type="submit"
                  disabled={!draft.trim() || sendMessage.isPending}
                >
                  <Send className="size-4" aria-hidden />
                  <span className="hidden sm:inline">Envoyer</span>
                </Button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Modale nouvelle conversation */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouvelle discussion</DialogTitle>
            <DialogDescription>
              Recherchez une personne de votre université pour démarrer une discussion privée ou un
              groupe.
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={!groupMode ? "default" : "outline"}
              onClick={() => {
                setGroupMode(false);
                setPickedIds([]);
              }}
            >
              Privée
            </Button>
            <Button
              type="button"
              size="sm"
              variant={groupMode ? "default" : "outline"}
              onClick={() => setGroupMode(true)}
            >
              <Users className="size-4" aria-hidden /> Groupe
            </Button>
          </div>

          {groupMode && (
            <Input
              placeholder="Nom du groupe…"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          )}

          <Input
            placeholder="Rechercher un nom (min. 2 lettres)…"
            value={peopleQ}
            onChange={(e) => setPeopleQ(e.target.value)}
          />

          <div className="max-h-60 overflow-y-auto rounded-lg border">
            {peopleQ.trim().length < 2 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">
                Tapez au moins 2 caractères pour rechercher.
              </p>
            ) : peopleSearch.isLoading ? (
              <div className="p-3">
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (peopleSearch.data?.items ?? []).length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">
                Aucune personne trouvée.
              </p>
            ) : (
              <ul>
                {(peopleSearch.data?.items ?? []).map((person) => {
                  const picked = pickedIds.includes(person.id);
                  return (
                    <li key={person.id} className="border-b last:border-b-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!groupMode) {
                            openPrivate.mutate(person.id);
                          } else {
                            setPickedIds((prev) =>
                              picked
                                ? prev.filter((id) => id !== person.id)
                                : [...prev, person.id],
                            );
                          }
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/60",
                          picked && "bg-primary/10",
                        )}
                      >
                        <Avatar initials={initials(person.name)} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{person.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {roleLabels[person.role]}
                          </p>
                        </div>
                        {groupMode && picked && (
                          <span className="text-xs font-semibold text-primary">Ajouté</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {groupMode && (
            <DialogFooter>
              <Button
                disabled={
                  groupName.trim().length < 2 ||
                  pickedIds.length === 0 ||
                  createGroup.isPending
                }
                onClick={() => createGroup.mutate()}
              >
                Créer le groupe ({pickedIds.length})
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

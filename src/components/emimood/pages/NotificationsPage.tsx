import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusPill } from "@/components/emimood/atoms/StatusPill";
import { Heading } from "@/components/emimood/molecules/Heading";
import { ErrorState } from "@/components/emimood/molecules/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/errors";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Page<T> = { items: T[]; total: number; page: number; page_size: number; pages: number };
type NotificationOut = {
  id: string;
  notification_type: string;
  title: string;
  content: string;
  is_read: boolean;
  created_at: string;
  actor: { id: string; name: string; avatar_url: string | null } | null;
};

export function NotificationsPage() {
  const client = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const notifications = useQuery({
    queryKey: ["notifications", "list", unreadOnly],
    queryFn: () =>
      api<Page<NotificationOut>>("/notifications", {
        query: {
          page: "1",
          page_size: "50",
          ...(unreadOnly ? { unread_only: "true" } : {}),
        },
      }),
  });

  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["notifications", "list"] }),
      client.invalidateQueries({ queryKey: ["notifications", "unread"] }),
    ]);
  };

  const markRead = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: "POST" }),
    onSuccess: refresh,
    onError: (err) => toast.error(errorMessage(err)),
  });

  const markAllRead = useMutation({
    mutationFn: () => api("/notifications/read-all", { method: "POST" }),
    onSuccess: async () => {
      await refresh();
      toast.success("Toutes les notifications ont été marquées comme lues.");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
    onError: (err) => toast.error(errorMessage(err)),
  });

  const items = notifications.data?.items ?? [];

  return (
    <div className="page">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <Heading
          title="Notifications"
          subtitle="Restez informé des nouveaux cours, évaluations, commentaires et annonces."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={unreadOnly ? "default" : "outline"}
            onClick={() => setUnreadOnly((v) => !v)}
          >
            Non lues uniquement
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={markAllRead.isPending || items.every((n) => n.is_read)}
            onClick={() => markAllRead.mutate()}
          >
            <CheckCheck className="size-4" aria-hidden /> Tout marquer lu
          </Button>
        </div>
      </div>

      {notifications.error ? (
        <ErrorState
          error={notifications.error}
          onRetry={() => void notifications.refetch()}
        />
      ) : notifications.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : items.length === 0 ? (
        <div className="empty">
          <Bell className="mx-auto mb-3" />
          <p>{unreadOnly ? "Aucune notification non lue." : "Aucune notification."}</p>
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {items.map((n) => (
            <li
              key={n.id}
              className={cn(
                "flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-card p-4 shadow-(--shadow)",
                !n.is_read && "border-primary/40 bg-primary/5",
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!n.is_read && <StatusPill tone="info">Nouveau</StatusPill>}
                  <p className="text-sm font-semibold">{n.title}</p>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{n.content}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {n.actor ? `${n.actor.name} · ` : ""}
                  {fmtDateTime(n.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {!n.is_read && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => markRead.mutate(n.id)}
                  >
                    Lu
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-destructive hover:text-destructive"
                  aria-label="Supprimer la notification"
                  onClick={() => remove.mutate(n.id)}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

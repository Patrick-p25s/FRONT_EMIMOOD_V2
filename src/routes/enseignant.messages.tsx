import { createFileRoute } from "@tanstack/react-router";
import { MessagingView } from "@/features/shared/messaging/MessagingView";

export const Route = createFileRoute("/enseignant/messages")({
  component: () => (
    <MessagingView
      title="Messagerie"
      description="Discutez avec vos étudiants, collègues et groupes de classe."
    />
  ),
});

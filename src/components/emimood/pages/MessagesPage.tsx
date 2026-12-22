import { MessagingView } from "@/features/shared/messaging/MessagingView";

export const people = ["Hanta Rakoto", "Tiana Rasoa", "Mamy Andriamanalina"];

export function MessagesPage() {
  return (
    <div className="page">
      <MessagingView
        title="Messages"
        description="Discutez avec vos camarades, enseignants et groupes de classe."
      />
    </div>
  );
}

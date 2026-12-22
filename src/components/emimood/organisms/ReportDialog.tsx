import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/client";
import { isDemo } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";

type ReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultSubject?: string;
};

export function ReportDialog({ open, onOpenChange, defaultSubject = "" }: ReportDialogProps) {
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = subject.trim();
    const m = message.trim();
    if (s.length < 3) {
      setError("Le sujet doit contenir au moins 3 caractères.");
      return;
    }
    if (m.length < 10) {
      setError("Merci de décrire le problème (10 caractères minimum).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (!isDemo) {
        await api("/reports/", {
          method: "POST",
          body: { subject: s, message: m },
        });
      }
      toast.success("Votre signalement a bien été transmis à la modération.");
      setSubject(defaultSubject);
      setMessage("");
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="size-4 text-primary" aria-hidden /> Envoyer un signalement
          </DialogTitle>
          <DialogDescription>
            Signalez un bug, un contenu inapproprié ou un problème dans votre espace. L’équipe de
            modération pourra suivre et traiter votre demande.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="report-subject" className="text-sm font-medium">
              Sujet
            </label>
            <Input
              id="report-subject"
              placeholder="Ex. : Contenu inapproprié, bug d’affichage…"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={160}
              required
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="report-message" className="text-sm font-medium">
              Description détaillée
            </label>
            <Textarea
              id="report-message"
              rows={5}
              placeholder="Expliquez la situation avec le plus de précisions possible…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={5000}
              required
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Envoi…" : "Envoyer le signalement"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

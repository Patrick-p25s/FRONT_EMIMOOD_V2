import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth, roleHome, roleLabels, isDemo, canAccess, type Role } from "@/lib/auth";
import { safeNext } from "@/lib/api/list";
import { errorMessage } from "@/lib/errors";

type LoginSearch = { next?: string | undefined; reason?: string | undefined };

export const Route = createFileRoute("/connexion")({
  head: () => ({
    meta: [
      { title: "Connexion — EMIMood" },
      {
        name: "description",
        content: "Connectez-vous ou inscrivez-vous à votre espace EMIMood avec votre code d’invitation.",
      },
      { property: "og:title", content: "Connexion — EMIMood" },
      { property: "og:description", content: "Accédez à votre espace EMIMood." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): LoginSearch => ({
    next: typeof s["next"] === "string" ? s["next"] : undefined,
    reason: typeof s["reason"] === "string" ? s["reason"] : undefined,
  }),
  component: LoginPage,
});

function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("student");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const demo = isDemo;
  const search = Route.useSearch();

  const redirectAfterAuth = (userRole: Role) => {
    const next = safeNext(search.next);
    const nextPath = next?.split("?")[0];
    if (next && nextPath && canAccess(userRole, nextPath)) {
      navigate({ href: next, replace: true });
    } else {
      navigate({ to: roleHome[userRole], replace: true });
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-(--shadow)">
        <Link
          to="/"
          className="mb-5 flex items-center gap-2 text-lg font-extrabold text-foreground no-underline"
        >
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap size={18} />
          </span>
          EMIMood
        </Link>

        {search.reason === "session_expired" && (
          <p role="alert" className="mb-4 rounded-md border bg-muted px-3 py-2 text-sm">
            Votre session a expiré, reconnectez-vous.
          </p>
        )}

        <Tabs
          defaultValue="login"
          onValueChange={() => {
            setError("");
          }}
        >
          <TabsList className="mb-5 grid w-full grid-cols-2">
            <TabsTrigger value="login">Connexion</TabsTrigger>
            <TabsTrigger value="register">Inscription</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                setBusy(true);
                setError("");
                try {
                  const u = await login(String(f.get("email")), String(f.get("password")), role);
                  redirectAfterAuth(u.role);
                } catch (err) {
                  setError(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <h1 className="text-2xl font-bold">Bon retour</h1>
              <p className="mb-5 text-sm text-muted-foreground">Avec votre compte universitaire.</p>
              <label className="text-sm font-medium" htmlFor="login-email">
                Email
              </label>
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={demo ? "patrick@emit.mg" : ""}
                className="mb-3 mt-1"
              />
              <label className="text-sm font-medium" htmlFor="login-password">
                Mot de passe
              </label>
              <Input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                defaultValue={demo ? "demo1234" : ""}
                className="mb-4 mt-1"
              />
              {demo && (
                <fieldset className="mb-4">
                  <legend className="mb-2 text-sm font-medium">Démo : se connecter en tant que</legend>
                  <div className="grid gap-2">
                    {(Object.keys(roleLabels) as Role[]).map((r) => (
                      <label
                        key={r}
                        className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/50"
                      >
                        <input
                          type="radio"
                          name="role"
                          checked={role === r}
                          onChange={() => setRole(r)}
                        />
                        {roleLabels[r]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {error && (
                <p role="alert" className="mb-3 text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Connexion…" : "Se connecter"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const phone = String(f.get("phone_number") ?? "").trim();
                setBusy(true);
                setError("");
                try {
                  const u = await register({
                    first_name: String(f.get("first_name")).trim(),
                    last_name: String(f.get("last_name")).trim(),
                    email: String(f.get("email")).trim(),
                    password: String(f.get("password")),
                    invitation_code: String(f.get("invitation_code")).trim(),
                    ...(phone ? { phone_number: phone } : {}),
                  });
                  redirectAfterAuth(u.role);
                } catch (err) {
                  setError(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <h1 className="text-2xl font-bold">Créer un compte</h1>
              <p className="mb-5 text-sm text-muted-foreground">
                Munissez-vous du code de classe ou d’invitation fourni par votre établissement.
              </p>
              <div className="mb-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-medium" htmlFor="reg-first">
                    Prénom
                  </label>
                  <Input id="reg-first" name="first_name" autoComplete="given-name" required className="mt-1" />
                </div>
                <div>
                  <label className="text-sm font-medium" htmlFor="reg-last">
                    Nom
                  </label>
                  <Input id="reg-last" name="last_name" autoComplete="family-name" required className="mt-1" />
                </div>
              </div>
              <label className="text-sm font-medium" htmlFor="reg-email">
                Email
              </label>
              <Input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="mb-3 mt-1"
              />
              <label className="text-sm font-medium" htmlFor="reg-phone">
                Téléphone <span className="text-muted-foreground">(facultatif)</span>
              </label>
              <Input
                id="reg-phone"
                name="phone_number"
                type="tel"
                autoComplete="tel"
                className="mb-3 mt-1"
              />
              <label className="text-sm font-medium" htmlFor="reg-password">
                Mot de passe
              </label>
              <Input
                id="reg-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="mb-3 mt-1"
              />
              <label className="text-sm font-medium" htmlFor="reg-code">
                Code de classe ou d’invitation
              </label>
              <Input
                id="reg-code"
                name="invitation_code"
                placeholder="Ex. : EMIT-L2-XXXX"
                required
                className="mb-4 mt-1 font-mono"
              />
              {error && (
                <p role="alert" className="mb-3 text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Création du compte…" : "S’inscrire"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

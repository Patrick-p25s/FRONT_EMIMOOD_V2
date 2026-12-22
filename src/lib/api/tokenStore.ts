// Seul module qui lit/écrit l'access token en mémoire.
// Le refresh token est géré exclusivement via cookie HttpOnly côté serveur.
export const SESSION_KEY = "emimood.session";

let accessToken: string | null = null;

export const tokenStore = {
  getAccess: (): string | null => accessToken,
  setAccess: (t: string | null) => {
    accessToken = t;
  },
  hasSessionHint: (): boolean => {
    try {
      return localStorage.getItem(SESSION_KEY) === "1";
    } catch {
      return false;
    }
  },
  markSession: (active: boolean) => {
    try {
      if (active) localStorage.setItem(SESSION_KEY, "1");
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      /* stockage indisponible */
    }
  },
  clear: () => {
    accessToken = null;
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem("app.rt"); // nettoyage ancien format
    } catch {
      /* ignore */
    }
  },
};

/** Secondes avant expiration de l'access token (décodage pour le calendrier uniquement). */
export function accessExpiresIn(token: string | null = accessToken): number {
  if (!token) return -Infinity;
  try {
    const part = token.split(".")[1] ?? "";
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = (JSON.parse(json) as { exp?: number }).exp;
    return typeof exp === "number" ? exp - Date.now() / 1000 : Infinity;
  } catch {
    return Infinity;
  }
}

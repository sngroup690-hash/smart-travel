// CRM DE RELANCE commun aux sites (Frank, 13/12/2026) : outils sans écran, copiables tels quels d'un dépôt à l'autre.
// La base (migration smart-book 267) garde une fiche par prospect et par site, ses relances et la suite de messages du site.
// Chaque relance faite par le bouton WhatsApp est notée toute seule ; la suivante part avec le message suivant.

export type StatutCrm = "nouveau" | "relance" | "repondu" | "client" | "perdu";
export type FicheCrm = {
  site: string; cle: string; nom: string; telephone: string; statut: StatutCrm; relances: number;
  derniere_le: string | null; prochaine_le: string | null; note: string; cree_le: string; maj_le: string;
};
export type MessagesCrm = { messages: string[]; delai_jours: number };
/** Un prospect affiché dans l'admin : sa clé (id du compte ou numéro) et les mots qui remplissent les messages. */
export type ProspectCrm = { cle: string; nom: string; telephone: string; vars?: Record<string, string | number | null | undefined> };
/** Appel d'une fonction de la base (base.rpc) : chaque site passe le sien. */
export type AppelCrm = <T>(fonction: string, parametres: Record<string, unknown>) => Promise<T>;

export const STATUTS: { id: StatutCrm; nom: string; couleur: string }[] = [
  { id: "nouveau", nom: "Jamais relancé", couleur: "#9ca3af" },
  { id: "relance", nom: "Relancé", couleur: "#FFD400" },
  { id: "repondu", nom: "A répondu", couleur: "#60a5fa" },
  { id: "client", nom: "Client", couleur: "#3fe08e" },
  { id: "perdu", nom: "Pas intéressé", couleur: "#f87171" },
];

export const AIDE_VARIABLES = "{prenom} {nom} et les autres mots entre accolades proposés sous la liste sont remplacés pour chaque personne.";

/** Remplace {prenom}, {nom}, {ville}… ; un mot vide efface proprement l'espace autour. */
export function remplir(modele: string, p: ProspectCrm): string {
  const prenom = p.nom.trim().split(/\s+/)[0] ?? "";
  const vars: Record<string, string> = { prenom, nom: p.nom.trim() };
  for (const [k, v] of Object.entries(p.vars ?? {})) vars[k] = v === null || v === undefined ? "" : String(v);
  return modele
    .replace(/\{(\w+)\}/g, (_, k: string) => vars[k.toLowerCase()] ?? "")
    .replace(/Bonjour\s+,/g, "Bonjour,")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ ([,.!?])/g, "$1")
    .trim();
}

/** Le message de la relance suivante : relance 1 → message 1, relance 2 → message 2… puis on recommence. */
export function messageSuivant(messages: string[], fiche: FicheCrm | undefined, p: ProspectCrm): { texte: string; numero: number } {
  const n = (fiche?.relances ?? 0) + 1;
  const liste = messages.filter((m) => m.trim());
  if (!liste.length) return { texte: "", numero: n };
  return { texte: remplir(liste[(n - 1) % liste.length], p), numero: n };
}

export const aRelancer = (f: FicheCrm | undefined) =>
  !f || f.statut === "nouveau" || ((f.statut === "relance" || f.statut === "repondu") && !!f.prochaine_le && new Date(f.prochaine_le).getTime() <= Date.now());

export function depuis(d: string | null): string {
  if (!d) return "";
  const j = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);
  return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : `il y a ${j} jours`;
}

export function quand(d: string | null): string {
  if (!d) return "";
  const t = new Date(d), j = Math.ceil((t.getTime() - Date.now()) / 86_400_000);
  if (j <= 0) return "aujourd'hui";
  if (j === 1) return "demain";
  return t.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export const numeroWa = (t: string) => t.replace(/\D/g, "");

// Le conseiller IA : ce qui se décide dans le téléphone (questions proposées, discussion gardée sur place).
// Les réponses, elles, viennent du relais : c'est lui qui lit la base et qui contrôle chaque chiffre.

import type { Etape, Reponses } from "./types";

export type Source = { titre: string; url: string };

export type MessageConseiller = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  /** Réponse fixe à une demande dangereuse (faux document, visa « garanti », refus caché). */
  alerte?: boolean;
  /** Réponse recopiée de la base par le relais, quand l'IA n'a pas su répondre sans chiffre inconnu. */
  prudent?: boolean;
  /** Date du dernier contrôle des faits du parcours (AAAA-MM-JJ). */
  verifieLe?: string | null;
};

/** La discussion gardée dans le téléphone : les 40 derniers messages, par compte. */
export const MESSAGES_GARDES = 40;
export const cleHistorique = (userId: string) => `tv-conseiller-v1:${userId}`;

const texte = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Ne garde que de vraies adresses web, quatre au plus. */
export function nettoyerSources(v: unknown): Source[] {
  if (!Array.isArray(v)) return [];
  const vues = new Set<string>();
  const sources: Source[] = [];
  for (const s of v) {
    if (!s || typeof s !== "object") continue;
    const url = texte((s as { url?: unknown }).url, 300);
    if (!/^https?:\/\/[^\s<>"']+$/i.test(url) || vues.has(url)) continue;
    vues.add(url);
    sources.push({ titre: texte((s as { titre?: unknown }).titre, 80) || "Source officielle", url });
    if (sources.length === 4) break;
  }
  return sources;
}

/** Relit une discussion gardée dans le téléphone : tout ce qui n'a pas la bonne forme est écarté. */
export function nettoyerHistorique(v: unknown): MessageConseiller[] {
  if (!Array.isArray(v)) return [];
  const messages: MessageConseiller[] = [];
  for (const m of v) {
    if (!m || typeof m !== "object") continue;
    const brut = m as Record<string, unknown>;
    const content = texte(brut.content, 4000);
    if (!content || (brut.role !== "user" && brut.role !== "assistant")) continue;
    if (brut.role === "user") {
      messages.push({ role: "user", content });
      continue;
    }
    const sources = nettoyerSources(brut.sources);
    messages.push({
      role: "assistant",
      content,
      ...(sources.length ? { sources } : {}),
      ...(brut.alerte === true ? { alerte: true } : {}),
      ...(brut.prudent === true ? { prudent: true } : {}),
      ...(typeof brut.verifieLe === "string" && /^\d{4}-\d{2}-\d{2}$/.test(brut.verifieLe) ? { verifieLe: brut.verifieLe } : {}),
    });
  }
  return messages.slice(-MESSAGES_GARDES);
}

/** Ce qui part au relais avec la question : les six derniers messages, sans les sources. */
export function pourRelais(messages: MessageConseiller[]): { role: "user" | "assistant"; content: string }[] {
  return messages.slice(-6).map(({ role, content }) => ({ role, content: content.slice(0, 1200) }));
}

/** Le nom d'hôte d'une source, pour l'afficher court (« gov.uk »). */
export function hoteDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

/** « 2026-11-15 » → « 15/11/2026 ». */
export function dateCourte(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

const PAR_PROJET: Record<NonNullable<Reponses["projet"]>, string[]> = {
  ETUDES: ["Combien d'argent faut-il prouver pour le visa d'études, et sous quelle forme ?", "Quel test de langue dois-je passer ?"],
  TRAVAIL: ["Quelles sont les conditions pour obtenir ce visa de travail ?", "Comment reconnaître une fausse offre d'emploi ?"],
  LANGUE: ["Combien d'argent faut-il prouver pour un séjour linguistique ?", "Quel niveau de langue faut-il au départ ?"],
  TOURISME: ["Combien d'argent faut-il montrer pour ce voyage ?", "Quelles pièces montrent que je vais rentrer ?"],
};

/** Cinq questions pour démarrer, choisies selon le parcours de la personne. */
export function questionsSuggerees(
  reponses: Pick<Reponses, "projet" | "passeport">,
  etapes: Pick<Etape, "ordre" | "titre" | "faite" | "reservee">[],
): string[] {
  const questions: string[] = [];
  const prochaine = etapes.find((e) => !e.faite && !e.reservee);
  if (prochaine) questions.push(`Comment réussir l'étape ${prochaine.ordre}, « ${prochaine.titre} » ?`);
  if (reponses.projet) questions.push(...PAR_PROJET[reponses.projet]);
  questions.push(reponses.passeport ? "Quels papiers dois-je lancer en premier ?" : "Comment faire mon passeport, et combien coûte-t-il ?");
  questions.push("Quels sont les motifs de refus les plus fréquents ?", "Quelles arnaques dois-je éviter ?", "Combien de temps prend le visa ?");
  return [...new Set(questions)].slice(0, 5);
}

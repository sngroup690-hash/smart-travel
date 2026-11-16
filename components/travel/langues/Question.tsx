"use client";

// Les briques d'une question : le document à lire, les choix, la correction expliquée.

import { Check, X } from "lucide-react";
import { cx } from "@/components/ui/base";
import type { Correction, QuestionPassage, TextePassage } from "@/lib/travel/langues/types";

/** Le document à lire : annonce, courriel, article, panneau… */
export function DocumentALire({ texte, langue }: { texte: TextePassage; langue: string }) {
  return (
    <div className="carte rounded-carte p-4" lang={langue}>
      {texte.genre ? <p className="mb-1 text-mention font-semibold uppercase tracking-wide text-green-700">{texte.genre}</p> : null}
      {texte.titre ? <p className="mb-2 font-titre text-[16px] font-semibold text-ink">{texte.titre}</p> : null}
      <p className="whitespace-pre-line text-[16px] leading-relaxed text-ink">{texte.contenu ?? ""}</p>
    </div>
  );
}

/**
 * Les choix d'une question.
 *   Sans correction : on choisit. Avec correction : le bon choix est en vert, le choix faux de la personne en rouge.
 */
export function ListeChoix({
  question,
  choisi,
  correction,
  bloque,
  langue,
  surChoisir,
}: {
  question: QuestionPassage;
  choisi: string | null;
  correction: Correction | null;
  bloque?: boolean;
  langue: string;
  surChoisir?: (cle: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Réponses" className="flex flex-col gap-2">
      {question.choix.map((c) => {
        const estChoisi = choisi === c.cle;
        const estBon = correction?.bonne === c.cle;
        const estFaux = correction !== null && estChoisi && !estBon;
        return (
          <button
            key={c.cle}
            type="button"
            role="radio"
            aria-checked={estChoisi}
            disabled={bloque || correction !== null}
            onClick={() => surChoisir?.(c.cle)}
            className={cx(
              "flex min-h-[52px] w-full items-start gap-3 rounded-champ border p-3 text-left text-[15px] transition-colors disabled:cursor-default",
              estBon ? "border-green-600 bg-green-100 text-ink" : estFaux ? "border-danger text-ink" : estChoisi ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink hover:border-green-600",
            )}
          >
            <span
              className={cx(
                "montant mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-petit font-semibold",
                estBon ? "bg-green-600 text-on-green" : estFaux ? "bg-danger text-on-danger" : estChoisi ? "bg-green-600 text-on-green" : "border border-line text-ink-muted",
              )}
            >
              {estBon ? <Check aria-hidden size={16} /> : estFaux ? <X aria-hidden size={16} /> : c.cle}
            </span>
            <span className="min-w-0 flex-1 whitespace-pre-line leading-snug" lang={langue}>
              {c.texte}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** La correction : pourquoi la bonne réponse est bonne, puis pourquoi chaque autre choix est faux. */
export function Explications({ question, correction, choisi }: { question: QuestionPassage; correction: Correction; choisi: string | null }) {
  const bon = question.choix.find((c) => c.cle === correction.bonne);
  const autres = question.choix.filter((c) => c.cle !== correction.bonne);
  return (
    <div className="flex flex-col gap-3 rounded-carte border border-line p-4" aria-live="polite">
      <p className={cx("flex items-center gap-2 text-[15px] font-semibold", correction.juste ? "text-green-700" : "text-danger")}>
        {correction.juste ? <Check aria-hidden size={18} /> : <X aria-hidden size={18} />}
        {correction.juste ? "Bonne réponse" : choisi ? "Ce n'est pas la bonne réponse" : "Question laissée sans réponse"}
      </p>
      <div>
        <p className="text-petit font-semibold text-ink">
          La bonne réponse : {correction.bonne}
          {bon && bon.texte.length <= 60 && !bon.texte.includes("\n") ? ` (${bon.texte})` : ""}
        </p>
        <p className="mt-1 text-[15px] leading-relaxed text-ink">{correction.explication}</p>
      </div>
      <div>
        <p className="text-petit font-semibold text-ink">{autres.length > 1 ? "Pourquoi les autres réponses sont fausses" : "Pourquoi l'autre réponse est fausse"}</p>
        <ul className="mt-1 flex flex-col gap-2">
          {autres.map((c) => (
            <li key={c.cle} className="flex items-start gap-2 text-petit text-ink">
              <span className={cx("montant mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-mention font-semibold", c.cle === choisi ? "bg-danger text-on-danger" : "border border-line text-ink-muted")}>
                {c.cle}
              </span>
              <span className="min-w-0 flex-1 leading-relaxed">
                {c.cle === choisi ? <strong className="font-semibold">Votre réponse. </strong> : null}
                {correction.explications[c.cle] ?? ""}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

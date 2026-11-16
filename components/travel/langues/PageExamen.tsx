"use client";

// La page d'un examen : son format officiel, ses épreuves, et pour chaque épreuve ouverte les trois modes
// (entraînement corrigé, examen blanc minuté, révision des erreurs). Une épreuve pas encore prête est dite « à venir ».

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpenCheck, Clock, ExternalLink, ListChecks, RotateCcw, Timer } from "lucide-react";
import { Badge, Bouton, Carte, TitreCarte } from "@/components/ui/base";
import { ecrireDuree, raisonAVenir } from "@/lib/travel/langues/formats";
import { ecrireCecrl, ecrireFourchette, ecrireNclc, estimer } from "@/lib/travel/langues/score";
import type { EpreuveOuverte, FicheEpreuve, FicheExamen, Mode } from "@/lib/travel/langues/types";
import { useCatalogue } from "./useCatalogue";

const jour = (texte: string) => new Date(texte).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/** Noms courts des épreuves, pour que la table des niveaux tienne sur un téléphone. */
const NOMS_COURTS: Record<string, string> = { CO: "Écoute", CE: "Lecture", EE: "Écrit", EO: "Oral", LANGUE: "Langue" };

function CarteEpreuve({
  examen,
  epreuve,
  ouverte,
  expire,
  examensApresEssai,
  complet,
  correctionsJour,
  enAction,
  surLancer,
}: {
  examen: FicheExamen;
  epreuve: FicheEpreuve;
  ouverte: EpreuveOuverte | null;
  /** Vrai sans la formule Complet (ni essai en cours). */
  expire: boolean;
  examensApresEssai: number;
  complet: boolean;
  correctionsJour: number;
  enAction: string | null;
  surLancer: (mode: Mode, partie: number | null) => void;
}) {
  const production = Boolean(epreuve.production);
  const jouable = ouverte !== null && ouverte.sujets > 0;
  const examenEnCours = ouverte?.enCours.find((p) => p.mode === "EXAMEN") ?? null;
  const examenFerme = expire && examensApresEssai <= 0 && !examenEnCours;
  const cle = (mode: Mode, partie: number | null) => `${epreuve.code}|${mode}|${partie ?? ""}`;
  const occupe = enAction !== null;

  return (
    <Carte phare={jouable} className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-titre text-[17px] font-semibold text-ink">{epreuve.nom}</h2>
          <p className="montant mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-petit text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <ListChecks aria-hidden size={14} /> {epreuve.questions} {epreuve.competence === "EE" || epreuve.competence === "EO" ? "tâches" : "questions"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden size={14} /> {ecrireDuree(epreuve.duree)}
            </span>
          </p>
        </div>
        {jouable ? <Badge ton="vert">Ouvert</Badge> : <Badge ton="jaune">À venir</Badge>}
      </div>

      <ul className="flex flex-col gap-1 pl-5 text-petit text-ink-muted">
        {epreuve.format.map((ligne) => (
          <li key={ligne} className="list-disc">
            {ligne}
          </li>
        ))}
      </ul>

      {!jouable ? (
        <p className="rounded-champ border border-line p-3 text-petit text-ink">{raisonAVenir(epreuve.competence)}</p>
      ) : (
        <>
          {/* Examen blanc */}
          <div className="flex flex-col gap-2 rounded-champ border border-line p-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <Timer aria-hidden size={18} className="text-green-700" /> Examen blanc
            </p>
            <p className="text-petit text-ink-muted">
              {production
                ? `Les ${epreuve.questions} tâches en ${ecrireDuree(epreuve.duree)}, comme le jour de l'examen. À la fin, chaque tâche est corrigée sur la grille officielle et vous recevez une note estimée.`
                : `${epreuve.questions} questions en ${ecrireDuree(epreuve.duree)}, comme le jour de l'examen. Aucune aide pendant l'épreuve : la correction complète arrive à la fin.`}
            </p>
            {epreuve.production === "oral" ? <p className="text-mention text-ink-muted">Il faut un micro (celui du téléphone suffit) et un endroit calme. À l&apos;oral, chaque échange passe par l&apos;intelligence artificielle : comptez un peu plus que la durée officielle.</p> : null}
            {examenFerme ? (
              <Link href="/abonnement" className="bouton-or inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
                Réservé à la formule Complet
              </Link>
            ) : (
              <Bouton disabled={occupe} onClick={() => surLancer("EXAMEN", null)}>
                {enAction === cle("EXAMEN", null) ? "Un instant" : examenEnCours ? "Reprendre l'examen en cours" : "Commencer l'examen blanc"}
              </Bouton>
            )}
          </div>

          {/* Entraînement corrigé */}
          <div className="flex flex-col gap-2 rounded-champ border border-line p-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <BookOpenCheck aria-hidden size={18} className="text-green-700" /> Entraînement corrigé
            </p>
            <p className="text-petit text-ink-muted">
              {production
                ? `Une tâche à la fois, sans minuteur. ${epreuve.production === "oral" ? "Vous parlez au micro" : "Vous écrivez"}, puis une intelligence artificielle corrige sur la grille officielle : vos erreurs, ce qui est réussi, et une version améliorée.`
                : "Une question à la fois. Après chaque réponse : la bonne réponse, et pourquoi chacun des autres choix est faux."}
            </p>
            {epreuve.partiesMaison ? <p className="text-mention text-ink-muted">Le découpage ci-dessous est le nôtre, pour s&apos;entraîner par niveau : l&apos;examen réel enchaîne les {epreuve.questions} questions.</p> : null}
            {production && correctionsJour > 0 ? <p className="text-mention text-ink-muted">{correctionsJour} correction{correctionsJour > 1 ? "s" : ""} par jour{complet ? "" : " sans la formule Complet"}.</p> : null}
            <div className="flex flex-col gap-2">
              {epreuve.parties.map((p) => (
                <button
                  key={p.numero}
                  type="button"
                  disabled={occupe}
                  onClick={() => surLancer("ENTRAINEMENT", p.numero)}
                  className="flex min-h-[52px] items-center justify-between gap-3 rounded-champ border border-line bg-white px-3 py-2 text-left transition-colors hover:border-green-600 disabled:opacity-45"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold text-ink">{p.titre}</span>
                    <span className="block text-mention text-ink-muted">{p.detail}</span>
                  </span>
                  <span className="montant shrink-0 text-mention text-ink-muted">{enAction === cle("ENTRAINEMENT", p.numero) ? "Un instant" : production ? "1 tâche" : `${p.questions} questions`}</span>
                </button>
              ))}
              {production ? null : (
                <Bouton variante="secondaire" disabled={occupe} onClick={() => surLancer("ENTRAINEMENT", null)}>
                  {enAction === cle("ENTRAINEMENT", null) ? "Un instant" : `Tout le sujet (${epreuve.questions} questions)`}
                </Bouton>
              )}
            </div>
          </div>

          {/* Révision des erreurs (questions à choix seulement) */}
          {production ? null : <div className="flex flex-col gap-2 rounded-champ border border-line p-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <RotateCcw aria-hidden size={18} className="text-green-700" /> Révision des erreurs
            </p>
            <p className="text-petit text-ink-muted">
              {ouverte.erreurs > 0
                ? `${ouverte.erreurs} ${ouverte.erreurs > 1 ? "questions ratées reviennent" : "question ratée revient"}, jusqu'à ce que vous répondiez juste.`
                : "Aucune erreur à revoir pour l'instant. Les questions ratées à l'entraînement ou à l'examen blanc reviendront ici."}
            </p>
            {ouverte.erreurs > 0 ? (
              <Bouton variante="secondaire" disabled={occupe} onClick={() => surLancer("REVISION", null)}>
                {enAction === cle("REVISION", null) ? "Un instant" : `Revoir mes erreurs${ouverte.erreurs > 20 ? " (20 à la fois)" : ""}`}
              </Bouton>
            ) : null}
          </div>}

          {ouverte.resultats.length ? (
            <div>
              <p className="mb-1 text-petit font-semibold text-ink">{production ? "Mes dernières corrections" : "Mes derniers examens blancs"}</p>
              <ul className="flex flex-col gap-2">
                {ouverte.resultats.map((r) => {
                  const e = r.bilan && !production ? estimer(examen, epreuve, r.bilan) : null;
                  return (
                    <li key={r.id}>
                      <Link href={`/langues/passage/${r.id}`} className="flex items-center justify-between gap-3 rounded-champ border border-line px-3 py-2 text-petit transition-colors hover:border-green-600">
                        <span className="min-w-0">
                          <span className="block font-medium text-ink">
                            {jour(r.termineLe)}
                            {production ? ` · ${r.mode === "EXAMEN" ? "examen blanc" : "entraînement"}` : r.bilan ? ` · ${r.bilan.justes}/${r.bilan.total}` : ""}
                          </span>
                          {e ? <span className="montant block text-mention text-ink-muted">Estimation : {ecrireFourchette(e)}{ecrireNclc(e) ? ` · ${ecrireNclc(e)}` : ecrireCecrl(e) ? ` · ${ecrireCecrl(e)}` : ""}</span> : null}
                        </span>
                        <span className="shrink-0 text-mention font-medium text-green-700">Voir la correction</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </Carte>
  );
}

export function PageExamen({ examen }: { examen: FicheExamen }) {
  const routeur = useRouter();
  const { catalogue, etat } = useCatalogue();
  const [enAction, setEnAction] = useState<string | null>(null);
  const [message, setMessage] = useState<{ texte: string; abonnement: boolean } | null>(null);

  async function lancer(epreuve: string, mode: Mode, partie: number | null) {
    setEnAction(`${epreuve}|${mode}|${partie ?? ""}`);
    setMessage(null);
    try {
      const { commencer } = await import("@/lib/travel/langues/base");
      const passage = await commencer(examen.code, epreuve, mode, partie);
      if (!passage) throw new Error("vide");
      routeur.push(`/langues/passage/${passage.id}`);
    } catch (e) {
      const { messageLangues, estLimiteAcces } = await import("@/lib/travel/langues/base");
      setMessage({ texte: messageLangues(e), abonnement: estLimiteAcces(e) });
      setEnAction(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href="/langues" className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-medium text-green-700">
        <ArrowLeft aria-hidden size={16} /> Tous les tests
      </Link>
      <div>
        <p className="text-petit text-ink-muted">{examen.organisme}</p>
        <h1 className="titre-lueur text-[24px]">{examen.nomComplet}</h1>
        <p className="mt-1 text-petit leading-relaxed text-ink-muted">{examen.niveaux}</p>
      </div>

      <Carte>
        <TitreCarte>Comment il est noté</TitreCarte>
        <p className="text-petit leading-relaxed text-ink">{examen.notation}</p>
        <p className="montant mt-2 text-mention text-ink-muted">Durée totale : {examen.dureeTotale}.</p>
        {examen.objectif ? <p className="mt-2 text-petit text-ink-muted">{examen.objectif.texte}</p> : null}
      </Carte>

      {message ? (
        <div role="alert" className="flex flex-col gap-2 rounded-champ border border-danger p-3">
          <p className="text-petit text-ink">{message.texte}</p>
          {message.abonnement ? (
            <Link href="/abonnement" className="bouton-or inline-flex min-h-[44px] items-center justify-center self-start rounded-champ px-4 text-petit font-semibold">
              Voir l&apos;abonnement
            </Link>
          ) : null}
        </div>
      ) : null}

      {etat === "erreur" && !catalogue ? (
        <Carte>
          <p className="text-petit text-ink">Pas de connexion. Les épreuves ouvertes s&apos;afficheront dès le retour du réseau.</p>
        </Carte>
      ) : null}

      {etat === "en-cours" && !catalogue ? (
        <div className="flex flex-col gap-3" aria-busy>
          {[0, 1].map((i) => (
            <div key={i} className="carte h-[120px] animate-pulse rounded-carte" />
          ))}
        </div>
      ) : (
        [...examen.epreuves]
          // Les épreuves ouvertes d'abord.
          .sort((a, b) => Number(!catalogue?.epreuves.some((e) => e.examen === examen.code && e.epreuve === a.code && e.sujets > 0)) - Number(!catalogue?.epreuves.some((e) => e.examen === examen.code && e.epreuve === b.code && e.sujets > 0)) || a.ordre - b.ordre)
          .map((epreuve) => (
            <CarteEpreuve
              key={epreuve.code}
              examen={examen}
              epreuve={epreuve}
              ouverte={catalogue?.epreuves.find((e) => e.examen === examen.code && e.epreuve === epreuve.code) ?? null}
              expire={catalogue ? !catalogue.complet : false}
              examensApresEssai={catalogue?.examensApresEssai ?? 0}
              complet={catalogue?.complet ?? true}
              correctionsJour={catalogue?.correctionsJour ?? 0}
              enAction={enAction}
              surLancer={(mode, partie) => lancer(epreuve.code, mode, partie)}
            />
          ))
      )}

      {examen.nclc ? (
        <Carte>
          <TitreCarte>Score et niveau NCLC</TitreCarte>
          <p className="mb-2 text-mention text-ink-muted">{examen.nclc.source}</p>
          <div className="overflow-x-auto">
            <table className="montant w-full min-w-[300px] border-collapse text-left text-petit">
              <thead>
                <tr className="text-ink-muted">
                  <th className="py-1 pr-2 font-medium">NCLC</th>
                  {examen.epreuves.map((e) => (
                    <th key={e.code} className="py-1 pr-2 font-medium" title={e.nom}>
                      {NOMS_COURTS[e.competence] ?? e.nom}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from(new Set(Object.values(examen.nclc.tables).flatMap((t) => t.map((l) => l.nclc))))
                  .sort((a, b) => b - a)
                  .map((niveau) => (
                    <tr key={niveau} className={niveau === examen.objectif?.nclc ? "font-semibold text-green-700" : "text-ink"}>
                      <td className="border-t border-line py-1.5 pr-2">{niveau}</td>
                      {examen.epreuves.map((e) => {
                        const ligne = examen.nclc?.tables[e.code]?.find((l) => l.nclc === niveau);
                        return (
                          <td key={e.code} className="border-t border-line py-1.5 pr-2">
                            {ligne ? (ligne.min === ligne.max ? ligne.min : `${ligne.min} à ${ligne.max}`) : ""}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <a href={examen.nclc.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-mention text-ink-muted underline">
            Voir la table officielle <ExternalLink aria-hidden size={12} />
          </a>
        </Carte>
      ) : null}

      <Carte>
        <TitreCarte>Exemples et pages officiels</TitreCarte>
        <p className="mb-2 text-petit text-ink-muted">Les sujets officiels appartiennent à l&apos;organisme : nous ne les recopions pas. Voici où les consulter.</p>
        <ul className="flex flex-col gap-2">
          {examen.liens.map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-2 text-petit font-medium text-green-700 underline">
                <ExternalLink aria-hidden size={14} className="mt-0.5 shrink-0" /> {l.titre}
              </a>
            </li>
          ))}
        </ul>
      </Carte>
    </div>
  );
}

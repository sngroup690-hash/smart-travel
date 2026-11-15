"use client";

// Le résultat du calculateur : billet du trajet, jauge de couverture du budget, détail des montants.

import { AlertTriangle, ExternalLink, Info, Plane } from "lucide-react";
import { Carte, cx } from "@/components/ui/base";
import { depuisEuro, ecrire, type Taux } from "@/lib/travel/devises";
import type { Faisabilite, Niveau } from "@/lib/travel/faisabilite";
import { destination as trouverDestination, nomProjet, paysDepart } from "@/lib/travel/pays";
import { Drapeau } from "./Drapeau";
import type { Apercu, Reponses } from "@/lib/travel/types";

const TON: Record<Niveau, { trait: string; texte: string; phrase: string }> = {
  vert: { trait: "var(--green-600)", texte: "text-green-700", phrase: "Votre capital couvre le budget exigé." },
  jaune: { trait: "var(--yellow-500)", texte: "text-yellow-500", phrase: "Vous êtes proche du budget exigé." },
  rouge: { trait: "var(--danger)", texte: "text-danger", phrase: "Le budget exigé n'est pas encore réuni." },
  inconnu: { trait: "var(--line)", texte: "text-ink-muted", phrase: "Indiquez votre capital pour voir votre couverture." },
};

/** Anneau de couverture : 0 à 100 %. */
export function Jauge({ couverture, niveau, taille = 168 }: { couverture: number | null; niveau: Niveau; taille?: number }) {
  const part = couverture === null ? 0 : Math.max(0, Math.min(1, couverture));
  const rayon = 52;
  const tour = 2 * Math.PI * rayon;
  const pourcent = couverture === null ? null : Math.min(999, Math.round(couverture * 100));
  return (
    <div className="halo relative shrink-0" style={{ width: taille, height: taille }}>
      <svg viewBox="0 0 120 120" className="relative h-full w-full -rotate-90" role="img" aria-label={pourcent === null ? "Couverture du budget inconnue" : `Budget couvert à ${pourcent} %`}>
        <circle cx="60" cy="60" r={rayon} fill="none" stroke="var(--line)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={rayon}
          fill="none"
          stroke={TON[niveau].trait}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${part * tour} ${tour}`}
          style={{ transition: "stroke-dasharray 900ms cubic-bezier(0.2, 0.8, 0.2, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="montant font-titre text-[34px] font-bold leading-none text-ink">{pourcent === null ? "?" : `${pourcent} %`}</span>
        <span className="mt-1 text-mention text-ink-muted">du budget</span>
      </div>
    </div>
  );
}

/** Le « billet » : d'où part la personne, où elle va, pour quel projet. */
export function Billet({ reponses, nomVisa }: { reponses: Reponses; nomVisa?: string }) {
  const depart = paysDepart(reponses.paysDepart);
  const arrivee = trouverDestination(reponses.destination);
  return (
    <div className="billet overflow-hidden rounded-carte">
      <div className="flex items-center gap-3 px-4 pb-4 pt-4">
        <div className="min-w-0 flex-1">
          <p className="text-mention uppercase tracking-wider text-ink-muted">Départ</p>
          <p className="truncate font-titre text-[20px] font-bold text-ink">{reponses.villeDepart || depart?.nom || "?"}</p>
          <p className="truncate text-petit text-ink-muted">
            {depart ? (
              <>
                <Drapeau code={depart.code} /> {depart.nom}
              </>
            ) : null}
          </p>
        </div>
        <div className="flex w-[92px] shrink-0 flex-col items-center text-green-700">
          <svg viewBox="0 0 92 30" className="h-[30px] w-full" aria-hidden>
            <path d="M4 26 Q46 -14 88 26" fill="none" stroke="currentColor" strokeWidth="2.5" className="trajet" />
          </svg>
          <Plane aria-hidden size={16} className="-mt-[34px] rotate-45" />
        </div>
        <div className="min-w-0 flex-1 text-right">
          <p className="text-mention uppercase tracking-wider text-ink-muted">Arrivée</p>
          <p className="truncate font-titre text-[20px] font-bold text-ink">{arrivee?.ville ?? "?"}</p>
          <p className="truncate text-petit text-ink-muted">
            {arrivee ? (
              <>
                {arrivee.nom} <Drapeau code={arrivee.code} />
              </>
            ) : null}
          </p>
        </div>
      </div>
      <div className="billet-decoupe flex items-center justify-between gap-3 px-4 py-3">
        <p className="shrink-0 text-petit text-ink">
          <span className="text-ink-muted">Projet : </span>
          <span className="font-semibold">{nomProjet(reponses.projet)}</span>
        </p>
        {nomVisa ? <p className="min-w-0 flex-1 truncate text-right text-mention text-ink-muted">{nomVisa}</p> : null}
      </div>
    </div>
  );
}

function LigneBudget({ libelle, montantOrigine, montantLocal, detail, source, estimation }: { libelle: string; montantOrigine: string; montantLocal: string | null; detail?: string; source?: string; estimation?: boolean }) {
  return (
    <li className="flex flex-col gap-0.5 border-b border-line py-3 last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[15px] text-ink">
          {libelle}
          {estimation ? <span className="ml-2 rounded-full bg-yellow-100 px-2 py-0.5 text-mention text-ink">estimation</span> : null}
        </span>
        <span className="montant shrink-0 text-[15px] font-semibold text-ink">{montantOrigine}</span>
      </div>
      <div className="flex items-baseline justify-between gap-3 text-mention text-ink-muted">
        <span className="min-w-0">
          {detail ? <span>{detail} </span> : null}
          {source ? (
            <a href={source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
              Source <ExternalLink aria-hidden size={12} />
            </a>
          ) : null}
        </span>
        {montantLocal ? <span className="montant shrink-0">{montantLocal}</span> : null}
      </div>
    </li>
  );
}

export function ResultatFaisabilite({
  apercu,
  faisabilite,
  reponses,
  taux,
  departExact,
  surDuree,
}: {
  apercu: Apercu;
  faisabilite: Faisabilite;
  reponses: Reponses;
  taux: Taux;
  departExact: boolean;
  /** Appelé quand la personne change la durée de son séjour (fonds exigés par jour ou par mois). */
  surDuree?: (duree: number) => void;
}) {
  const locale = reponses.devise ?? paysDepart(reponses.paysDepart)?.devise ?? "XAF";
  const enLocal = (euros: number | null) => {
    if (euros === null) return null;
    const m = depuisEuro(euros, locale, taux);
    return m === null ? null : ecrire(m, locale);
  };
  const ton = TON[faisabilite.niveau];
  const depart = paysDepart(reponses.paysDepart);

  return (
    <div className="flex flex-col gap-4">
      <Billet reponses={reponses} nomVisa={apercu.nomVisa} />

      <Carte phare className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
        <Jauge couverture={faisabilite.couverture} niveau={faisabilite.niveau} />
        <div className="flex min-w-0 flex-1 flex-col gap-2 text-center sm:text-left">
          <p className={cx("font-titre text-[18px] font-semibold", ton.texte)}>{ton.phrase}</p>
          <dl className="grid grid-cols-2 gap-3 text-left">
            <div className="rounded-champ border border-line p-3">
              <dt className="text-mention text-ink-muted">Budget {faisabilite.incomplet ? "connu" : "total"}</dt>
              <dd className="montant font-titre text-[18px] font-semibold text-ink">{ecrire(faisabilite.totalEur, "EUR")}</dd>
              <dd className="montant text-mention text-ink-muted">{enLocal(faisabilite.totalEur) ?? ""}</dd>
            </div>
            <div className="rounded-champ border border-line p-3">
              <dt className="text-mention text-ink-muted">{faisabilite.ecartEur > 0 ? "Reste à réunir" : "Votre capital"}</dt>
              <dd className={cx("montant font-titre text-[18px] font-semibold", faisabilite.ecartEur > 0 ? "text-yellow-500" : "text-green-700")}>
                {faisabilite.ecartEur > 0 ? ecrire(faisabilite.ecartEur, "EUR") : faisabilite.capitalEur === null ? "?" : ecrire(faisabilite.capitalEur, "EUR")}
              </dd>
              <dd className="montant text-mention text-ink-muted">{enLocal(faisabilite.ecartEur > 0 ? faisabilite.ecartEur : faisabilite.capitalEur) ?? ""}</dd>
            </div>
          </dl>
        </div>
      </Carte>

      <Carte>
        <h2 className="mb-1 text-[16px] text-ink">Le budget, ligne par ligne</h2>
        <p className="mb-2 text-mention text-ink-muted">
          Montants officiels{apercu.verifieLe ? `, vérifiés le ${new Date(`${apercu.verifieLe}T00:00:00`).toLocaleDateString("fr-FR")}` : ""}. Chaque ligne renvoie à sa source.
        </p>
        {faisabilite.duree && surDuree ? (
          <div className="mb-1 flex items-center justify-between gap-3 rounded-champ bg-green-100 px-3 py-2">
            <span className="text-petit text-ink">Durée de votre séjour</span>
            <span className="flex items-center gap-2">
              <button type="button" aria-label="Séjour plus court" onClick={() => surDuree(Math.max(1, faisabilite.duree!.valeur - 1))} className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-[18px] text-ink">
                −
              </button>
              <span className="montant min-w-[72px] text-center text-[15px] font-semibold text-ink">
                {faisabilite.duree.valeur} {faisabilite.duree.unite === "jour" ? (faisabilite.duree.valeur > 1 ? "jours" : "jour") : "mois"}
              </span>
              <button type="button" aria-label="Séjour plus long" onClick={() => surDuree(Math.min(faisabilite.duree!.max, faisabilite.duree!.valeur + 1))} className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-[18px] text-ink">
                +
              </button>
            </span>
          </div>
        ) : null}
        <ul>
          {faisabilite.lignes.map((l) => (
            <LigneBudget
              key={l.cle}
              libelle={l.libelle}
              montantOrigine={l.nonExige ? "Non exigée" : l.sansMontantFixe ? "Pas de montant fixe" : ecrire(l.montant, l.devise)}
              montantLocal={l.nonExige || l.euros === null ? null : l.devise === locale ? (l.devise === "EUR" ? null : ecrire(l.euros, "EUR")) : enLocal(l.euros)}
              detail={l.detail}
              source={l.source}
              estimation={l.estimation}
            />
          ))}
        </ul>
        {faisabilite.lignes.length === 0 ? <p className="text-petit text-ink-muted">Les montants de ce parcours sont en cours de vérification.</p> : null}
      </Carte>

      {faisabilite.autres.length ? (
        <Carte>
          <h2 className="mb-1 text-[16px] text-ink">À prévoir en plus, selon votre cas</h2>
          <p className="mb-2 text-mention text-ink-muted">Ces frais dépendent de votre situation : ils ne sont pas comptés dans le total ci-dessus.</p>
          <ul>
            {faisabilite.autres.map((l) => (
              <LigneBudget
                key={l.cle}
                libelle={l.libelle}
                montantOrigine={ecrire(l.montant, l.devise)}
                montantLocal={l.euros === null ? null : l.devise === locale ? (l.devise === "EUR" ? null : ecrire(l.euros, "EUR")) : enLocal(l.euros)}
                detail={l.detail}
                source={l.source}
              />
            ))}
          </ul>
        </Carte>
      ) : null}

      {faisabilite.incomplet ? (
        <p className="flex items-start gap-2 rounded-champ border border-line p-3 text-petit text-ink-muted">
          <Info aria-hidden size={18} className="mt-0.5 shrink-0" />
          {faisabilite.lignes.some((l) => l.sansMontantFixe)
            ? "Ce pays ne publie pas de montant fixe pour la preuve de fonds : il faut montrer assez d'argent pour le séjour et le retour. Le total affiché est donc un minimum."
            : "Un montant reste à confirmer auprès de la source officielle : le total affiché est donc un minimum."}
        </p>
      ) : null}
      {faisabilite.avecFamille ? (
        <p className="flex items-start gap-2 rounded-champ border border-line p-3 text-petit text-ink-muted">
          <Info aria-hidden size={18} className="mt-0.5 shrink-0" />
          Ce budget est celui d&apos;une personne seule. Si la famille part avec vous, la preuve de fonds exigée augmente pour chaque personne.
        </p>
      ) : null}
      {!departExact && depart ? (
        <p className="flex items-start gap-2 rounded-champ border border-line p-3 text-petit text-ink-muted">
          <Info aria-hidden size={18} className="mt-0.5 shrink-0" />
          Les montants du pays de destination sont les mêmes pour tous. Les lieux de dépôt indiqués sont pour l&apos;instant ceux du Cameroun : la version {depart.nom} arrive.
        </p>
      ) : null}
      <p className="flex items-start gap-2 text-mention text-ink-muted">
        <AlertTriangle aria-hidden size={16} className="mt-0.5 shrink-0" />
        Smart TRAVEL informe et accompagne. La décision de visa appartient toujours au consulat : personne ne peut la garantir, ni la vendre.
      </p>
    </div>
  );
}

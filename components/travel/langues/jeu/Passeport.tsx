"use client";

// Le passeport de langue : le statut, les chiffres de la personne et ses tampons (gagnés ou à gagner).

import Link from "next/link";
import { ArrowLeft, Check, Stamp } from "lucide-react";
import { Bouton, Carte, Progression, TitreCarte, cx } from "@/components/ui/base";
import { motsConnus, motsVus } from "@/lib/travel/langues/jeu/composer";
import { STATUTS, TAMPONS, statutDe } from "@/lib/travel/langues/jeu/regles";
import { useJeu } from "./FournisseurJeu";

function Chiffre({ valeur, libelle }: { valeur: number; libelle: string }) {
  return (
    <div className="rounded-champ border border-line bg-white p-3">
      <p className="montant font-titre text-[22px] font-semibold leading-none text-ink">{valeur}</p>
      <p className="mt-1 text-mention leading-tight text-ink-muted">{libelle}</p>
    </div>
  );
}

/** Un nombre écrit à la française : 1 500, 12 000. */
function nombre(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
}

function dateCourte(instant: string): string {
  const [a, m, j] = instant.slice(0, 10).split("-");
  return a && m && j ? `${j}/${m}/${a}` : "";
}

export function Passeport() {
  const { etat, chargement, relire } = useJeu();

  if (!etat) {
    return (
      <Carte>
        <p className="text-petit text-ink">{chargement === "erreur" ? "Pas de connexion. Votre passeport s'ouvrira dès le retour du réseau." : "Ouverture de votre passeport…"}</p>
        {chargement === "erreur" ? (
          <Bouton variante="secondaire" className="mt-3" onClick={relire}>
            Réessayer
          </Bouton>
        ) : null}
      </Carte>
    );
  }

  const statut = statutDe(etat.miles);
  const gagnes = new Map(etat.tampons.map((t) => [t.code, t.gagneLe]));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/langues/jeu" className="inline-flex min-h-[44px] items-center gap-2 text-petit font-semibold text-green-700">
          <ArrowLeft aria-hidden size={16} /> Vol du jour
        </Link>
        <h1 className="titre-lueur text-[24px]">Mon passeport de langue</h1>
      </div>

      <Carte phare className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-mention text-ink-muted">Votre statut</p>
            <p className="font-titre text-[24px] font-semibold leading-tight text-ink">{statut.nom}</p>
          </div>
          <p className="text-right">
            <span className="montant font-titre text-[24px] font-semibold leading-none text-ink">{nombre(etat.miles)}</span>
            <span className="block text-mention text-ink-muted">miles</span>
          </p>
        </div>
        {statut.suivant ? (
          <>
            <Progression valeur={statut.avancement} couleur="vert" libelle={`Avancement vers le statut ${statut.suivant.nom}`} />
            <p className="text-mention text-ink-muted">
              Encore <span className="montant">{nombre(statut.suivant.reste)}</span> miles pour devenir <strong className="text-ink">{statut.suivant.nom}</strong>.
            </p>
          </>
        ) : (
          <p className="text-mention text-ink-muted">Vous avez atteint le plus haut statut.</p>
        )}
      </Carte>

      <div className="grid grid-cols-2 gap-2">
        <Chiffre valeur={etat.serie} libelle={etat.serie > 1 ? "jours de suite" : "jour de suite"} />
        <Chiffre valeur={etat.record} libelle="meilleure série" />
        <Chiffre valeur={motsConnus(etat)} libelle={`mots connus sur ${motsVus(etat)} vus`} />
        <Chiffre valeur={etat.missions} libelle={etat.missions > 1 ? "missions faites" : "mission faite"} />
      </div>

      <Carte>
        <TitreCarte droite={<span className="text-mention text-ink-muted"><span className="montant">{gagnes.size}</span> sur <span className="montant">{TAMPONS.length}</span></span>}>
          <span className="flex items-center gap-2">
            <Stamp aria-hidden size={18} className="text-yellow-500" /> Mes tampons
          </span>
        </TitreCarte>
        <ul className="grid grid-cols-2 gap-2">
          {TAMPONS.map((t) => {
            const date = gagnes.get(t.code);
            return (
              <li key={t.code} className={cx("flex min-h-[104px] flex-col justify-between gap-1 rounded-champ border p-3", date ? "border-dashed border-green-600 bg-green-100" : "border-line bg-white opacity-70")}>
                <span>
                  <span className="flex items-start justify-between gap-1">
                    <span className="font-titre text-[15px] font-semibold leading-tight text-ink">{t.nom}</span>
                    {date ? <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" /> : null}
                  </span>
                  <span className="mt-1 block text-mention leading-snug text-ink-muted">{t.detail}</span>
                </span>
                <span className="text-[11px] text-ink-muted">{date ? `Gagné le ${dateCourte(date)}` : "À gagner"}</span>
              </li>
            );
          })}
        </ul>
      </Carte>

      <Carte>
        <TitreCarte>Les statuts</TitreCarte>
        <ol className="flex flex-col">
          {STATUTS.map((s, i) => {
            const atteint = etat.miles >= s.miles;
            return (
              <li key={s.nom} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
                <span className={cx("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-mention font-semibold", atteint ? "bg-green-600 text-on-green" : "border border-line text-ink-muted")}>{i + 1}</span>
                <span className={cx("flex-1 text-petit", atteint ? "font-semibold text-ink" : "text-ink-muted")}>{s.nom}</span>
                <span className="montant text-mention text-ink-muted">{nombre(s.miles)} miles</span>
              </li>
            );
          })}
        </ol>
      </Carte>

      <Carte className="text-petit leading-relaxed text-ink-muted">
        <strong className="text-ink">Billets flexibles : {etat.jokers}.</strong> Si vous manquez un jour, un billet flexible garde votre série. Vous en recevez un tous les sept jours de série, deux en réserve au plus.
      </Carte>
    </div>
  );
}

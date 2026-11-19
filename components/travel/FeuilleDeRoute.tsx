"use client";

// La feuille de route : les étapes dans l'ordre, une seule ouverte à la fois.
// Les étapes réservées reviennent sans contenu de la base : rien n'est caché « dans la page ».

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ExternalLink, FileText, Lock, MapPin, ShieldAlert, Undo2 } from "lucide-react";
import { Badge, Bouton, Carte, Progression, TitreCarte, cx } from "@/components/ui/base";
import { depuisEuro, ecrire, versEuro } from "@/lib/travel/devises";
import { avancement, etatsEtapes, type EtatEtape } from "@/lib/travel/essai";
import type { Etape, Montant } from "@/lib/travel/types";
import { useSession } from "./Session";
import { useFeuille } from "./useFeuille";

function nomSource(adresse: string): string {
  try {
    return new URL(adresse).hostname.replace(/^www\./, "");
  } catch {
    return adresse;
  }
}

function Cout({ cout }: { cout: Montant | null }) {
  const s = useSession();
  if (!cout || cout.montant === null) return null;
  const locale = s.reponses.devise && s.reponses.devise !== "EUR" ? s.reponses.devise : null;
  const euros = versEuro(cout.montant, cout.devise, s.taux);
  const autre = cout.devise === "EUR" ? (locale && euros !== null ? depuisEuro(euros, locale, s.taux) : null) : euros;
  const deviseAutre = cout.devise === "EUR" ? locale : "EUR";
  return (
    <p className="montant text-petit text-ink">
      <span className="text-ink-muted">Coût : </span>
      <strong>{ecrire(cout.montant, cout.devise)}</strong>
      {autre !== null && deviseAutre ? <span className="text-ink-muted"> (environ {ecrire(autre, deviseAutre)})</span> : null}
      {cout.source ? (
        <a href={cout.source} target="_blank" rel="noreferrer" className="ml-2 inline-flex min-h-[44px] items-center gap-1 text-mention text-ink-muted underline">
          Source <ExternalLink aria-hidden size={12} />
        </a>
      ) : null}
    </p>
  );
}

// Frank (18/11/2026) : « l'étape "préparer son CV et sa lettre de motivation" doit aider la personne à le faire ».
// Une étape qui parle d'une chose que Smart TRAVEL sait faire ouvre directement l'outil, au lieu d'un simple texte.
const OUTILS: { motif: RegExp; href: string; texte: string }[] = [
  { motif: /\bcv\b|curriculum|lettre de motivation/i, href: "/emploi/cv", texte: "Préparer mon CV maintenant" },
  { motif: /anglais|allemand|langue|ielts|toefl|toeic|tcf|tef|goethe|delf|dalf/i, href: "/langues", texte: "M'entraîner à la langue" },
  { motif: /offre|emploi|employeur|candidat|recrut/i, href: "/emploi", texte: "Voir les offres d'emploi" },
  { motif: /billet|vol\b|avion|compagnie a[ée]rienne/i, href: "/billet", texte: "Demander mon billet d'avion" },
];
function outilPour(etape: Etape): { href: string; texte: string } | null {
  const t = `${etape.titre} ${etape.description ?? ""}`;
  return OUTILS.find((o) => o.motif.test(t)) ?? null;
}

function CarteEtape({ etape, etat, enAction, surValider }: { etape: Etape; etat: EtatEtape; enAction: boolean; surValider: (fait: boolean) => void }) {
  const [ouverte, setOuverte] = useState(etat === "en-cours");
  const lisible = etat === "faite" || etat === "en-cours";
  const outil = outilPour(etape);
  return (
    <li className={cx("etape-entree rounded-carte", etat === "en-cours" ? "carte-phare etape-active" : "carte", etat === "a-venir" && "opacity-70")} style={{ animationDelay: `${Math.min(etape.ordre, 12) * 60}ms` }}>
      <button type="button" className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={lisible ? ouverte : undefined} onClick={() => lisible && setOuverte((o) => !o)} disabled={!lisible}>
        <span
          className={cx(
            "montant flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold",
            etat === "faite" ? "bg-green-600 text-on-green" : etat === "en-cours" ? "border-2 border-green-600 text-green-700" : "border border-line text-ink-muted",
          )}
        >
          {etat === "faite" ? <Check aria-hidden size={18} /> : etat === "reservee" ? <Lock aria-hidden size={15} /> : etape.ordre}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">{etape.titre}</span>
          <span className="block text-mention text-ink-muted">
            {etat === "faite" ? "Validée" : etat === "en-cours" ? "À faire maintenant" : etat === "reservee" ? "Réservée aux abonnés" : "S'ouvre après l'étape précédente"}
          </span>
        </span>
        {etat === "reservee" ? <Badge ton="jaune">Abonnés</Badge> : lisible ? <ChevronDown aria-hidden size={20} className={cx("shrink-0 text-ink-muted transition-transform", ouverte && "rotate-180")} /> : null}
      </button>

      {lisible && ouverte ? (
        <div className="etape-ouvre flex flex-col gap-3 border-t border-line px-4 pb-4 pt-3">
          {etape.description ? <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{etape.description}</p> : null}
          {etape.ou ? (
            <p className="flex items-start gap-2 text-petit text-ink">
              <MapPin aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
              {/^https?:\/\/\S+$/.test(etape.ou) ? (
                <a href={etape.ou} target="_blank" rel="noreferrer" className="min-w-0 break-all font-medium text-green-700 underline">
                  {nomSource(etape.ou)}
                </a>
              ) : (
                etape.ou
              )}
            </p>
          ) : null}
          <Cout cout={etape.cout} />
          {etape.documents.length ? (
            <div>
              <p className="mb-1 flex items-center gap-2 text-petit font-semibold text-ink">
                <FileText aria-hidden size={16} className="text-yellow-500" /> Pièces à réunir
              </p>
              <ul className="flex flex-col gap-1 pl-6 text-petit text-ink-muted">
                {etape.documents.map((d) => (
                  <li key={d} className="list-disc">
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {outil ? (
            <Link href={outil.href} className="bouton-or inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
              {outil.texte} <ArrowRight aria-hidden size={18} />
            </Link>
          ) : null}
          {etat === "en-cours" ? (
            <Bouton disabled={enAction} onClick={() => surValider(true)}>
              <Check aria-hidden size={18} /> {enAction ? "Un instant" : "J'ai terminé cette étape"}
            </Bouton>
          ) : (
            <Bouton variante="discret" disabled={enAction} onClick={() => surValider(false)} className="self-start">
              <Undo2 aria-hidden size={16} /> Rouvrir cette étape
            </Bouton>
          )}
        </div>
      ) : null}

      {etat === "reservee" ? (
        <div className="border-t border-line px-4 pb-4 pt-3">
          <p className="mb-2 text-petit text-ink-muted">Le détail de cette étape, ses pièces et ses adresses s&apos;ouvrent avec l&apos;abonnement.</p>
          <Link href="/abonnement" className="bouton-or inline-flex min-h-[44px] items-center justify-center rounded-champ px-4 text-petit font-semibold">
            Voir l&apos;abonnement
          </Link>
        </div>
      ) : null}
    </li>
  );
}

export function FeuilleDeRoute() {
  const { feuille, etat, action, message, valider } = useFeuille();

  if (etat === "en-cours" && !feuille) {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        {[0, 1, 2].map((i) => (
          <div key={i} className="carte h-[76px] animate-pulse rounded-carte" />
        ))}
      </div>
    );
  }
  if (etat === "erreur" && !feuille) {
    return (
      <Carte>
        <p className="text-petit text-ink">Pas de connexion. Votre feuille de route se chargera dès le retour du réseau.</p>
      </Carte>
    );
  }
  const p = feuille?.procedure;
  if (!feuille || !p) {
    return (
      <Carte className="flex flex-col gap-2">
        <h1 className="text-[20px] text-ink">Ce parcours est en cours de vérification</h1>
        <p className="text-petit text-ink-muted">Nous ne publions une feuille de route qu&apos;après avoir contrôlé chaque montant sur les sources officielles. Elle s&apos;ouvrira ici.</p>
        <Link href="/profil" className="text-petit font-medium text-green-700 underline">
          Changer de destination ou de projet
        </Link>
      </Carte>
    );
  }

  const etats = etatsEtapes(feuille.etapes);
  const fait = avancement(feuille.etapes);
  const expire = feuille.acces === "EXPIRE";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">Ma feuille de route</p>
        <h1 className="titre-lueur text-[24px]">{p.nomVisa}</h1>
      </div>

      <Carte>
        <p className="text-[15px] leading-relaxed text-ink">{p.resume}</p>
        {p.testLangue ? (
          <p className="mt-2 text-petit text-ink-muted">
            <span className="font-semibold text-ink">Langue : </span>
            {p.testLangue}
          </p>
        ) : null}
        <div className="mt-3 flex items-center gap-3">
          <Progression valeur={fait} couleur="vert" libelle="Étapes validées" />
          <span className="montant shrink-0 text-petit font-semibold text-ink">
            {feuille.etapes.filter((e) => e.faite).length}/{feuille.etapes.length}
          </span>
        </div>
        {p.verifieLe ? <p className="mt-2 text-mention text-ink-muted">Vérifié sur les sources officielles le {new Date(`${p.verifieLe}T00:00:00`).toLocaleDateString("fr-FR")}.</p> : null}
        {!feuille.departExact ? <p className="mt-2 text-mention text-ink-muted">Les lieux de dépôt cités sont ceux du Cameroun. La version de votre pays arrive.</p> : null}
      </Carte>

      {p.conditions.length ? (
        <Carte>
          <TitreCarte>Les conditions à remplir</TitreCarte>
          <ul className="flex flex-col gap-2 text-petit text-ink">
            {p.conditions.map((c) => (
              <li key={c} className="flex items-start gap-2">
                <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
                {c}
              </li>
            ))}
          </ul>
        </Carte>
      ) : null}

      {message ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
          {message}
        </p>
      ) : null}

      <ol className="flex flex-col gap-3">
        {etats.map(({ etape, etat: e }) => (
          <CarteEtape key={`${etape.id}-${e}`} etape={etape} etat={e} enAction={action === etape.id} surValider={(f) => valider(etape.id, f)} />
        ))}
      </ol>

      {p.arnaques.length ? (
        <Carte>
          <TitreCarte>
            <span className="flex items-center gap-2">
              <ShieldAlert aria-hidden size={18} className="text-danger" /> Arnaques à connaître
            </span>
          </TitreCarte>
          <ul className="flex flex-col gap-2 pl-5 text-petit text-ink">
            {p.arnaques.map((a) => (
              <li key={a} className="list-disc">
                {a}
              </li>
            ))}
          </ul>
        </Carte>
      ) : null}

      {expire ? (
        <Carte phare className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Lock aria-hidden size={18} className="text-yellow-500" /> Motifs de refus et conseils du terrain
          </p>
          <p className="text-petit text-ink-muted">Ce que les consulats refusent le plus souvent pour ce visa, et les conseils de ceux qui sont déjà partis : réservés aux abonnés.</p>
          <Link href="/abonnement" className="bouton-or inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            S&apos;abonner
          </Link>
        </Carte>
      ) : (
        <>
          {p.motifsRefus.length ? (
            <Carte>
              <TitreCarte>Pourquoi ce visa est souvent refusé</TitreCarte>
              <ul className="flex flex-col gap-2 pl-5 text-petit text-ink">
                {p.motifsRefus.map((m) => (
                  <li key={m} className="list-disc">
                    {m}
                  </li>
                ))}
              </ul>
            </Carte>
          ) : null}
          {p.conseils.length ? (
            <Carte>
              <TitreCarte>Conseils du terrain</TitreCarte>
              <ul className="flex flex-col gap-3 text-petit text-ink">
                {p.conseils.map((c) => (
                  <li key={c.texte}>
                    {c.texte}
                    {c.source ? (
                      <a href={c.source} target="_blank" rel="noreferrer" className="ml-2 inline-flex min-h-[44px] items-center gap-1 text-mention text-ink-muted underline">
                        {nomSource(c.source)} <ExternalLink aria-hidden size={12} />
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Carte>
          ) : null}
        </>
      )}

      {p.sources.length ? (
        <Carte>
          <TitreCarte>Sources officielles</TitreCarte>
          <ul className="flex flex-col gap-1 text-petit">
            {p.sources.map((src) => (
              <li key={src}>
                <a href={src} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] max-w-full items-center gap-1 text-green-700 underline">
                  <span className="truncate">{nomSource(src)}</span> <ExternalLink aria-hidden size={12} className="shrink-0" />
                </a>
              </li>
            ))}
          </ul>
        </Carte>
      ) : null}
    </div>
  );
}

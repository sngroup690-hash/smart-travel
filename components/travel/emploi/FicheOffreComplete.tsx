"use client";

// La page d'une offre d'emploi (/emploi/offre/<id>) : l'affiche ou le visuel de l'annonce, tout son texte, l'employeur,
// le lieu, le pays, les dates, comment postuler (e-mail, téléphone, WhatsApp, lien), la source et la mise en garde
// contre les arnaques ; puis, en bas, la fiche « Bien postuler » (entreprise, ce qu'elle cherche, CV et lettre adaptés).

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CalendarDays, Check, Copy, Loader2, Mail, MapPin, MessageCircle, Phone, ShieldAlert, Sparkles } from "lucide-react";
import { Badge, Carte } from "@/components/ui/base";
import { dateCourte } from "@/lib/travel/conseiller";
import {
  aujourdhuiIso,
  contactsDe,
  creerCandidature,
  estMobile,
  lienWhatsApp,
  numeroComplet,
  lireFiche,
  lireOffre,
  PAYS_LOCAUX,
  SOURCES,
  type FicheOffre,
  type OffreDetail,
} from "@/lib/travel/emploi";
import { useSession } from "../Session";
import { Fiche } from "./OffresPays";

const message = (e: unknown, defaut: string): string => (e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : defaut);
const sansPage = (url: string) => /^https:\/\/travel\.smartbookcm\.com\//.test(url);
/** Le texte de l'annonce, coupé en morceaux lisibles (les sources séparent leurs rubriques par « · »). */
const morceaux = (t: string): string[] => t.split(/\s+·\s+/).map((x) => x.trim()).filter(Boolean);

export function FicheOffreComplete({ id }: { id: string }) {
  const s = useSession();
  const [offre, setOffre] = useState<OffreDetail | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "introuvable" | "erreur">("en-cours");
  const [fiche, setFiche] = useState<FicheOffre | "en-cours" | { erreur: string } | undefined>(undefined);
  const [notee, setNotee] = useState(false);
  const [copie, setCopie] = useState("");

  useEffect(() => {
    if (!s.userId) return;
    let vivant = true;
    lireOffre(id)
      .then((o) => {
        if (!vivant) return;
        setOffre(o);
        setEtat(o ? "" : "introuvable");
        if (o) {
          // « Bien postuler » se prépare tout de suite, en bas de la page
          setFiche("en-cours");
          // l'IA gratuite ne répond pas toujours du premier coup : un deuxième essai part tout seul 15 s plus tard
          lireFiche(o.id)
            .catch(() => new Promise<void>((ok) => window.setTimeout(ok, 15_000)).then(() => lireFiche(o.id)))
            .then((f) => vivant && setFiche(f))
            .catch((e) => vivant && setFiche({ erreur: message(e, "La fiche n'a pas pu être préparée. Rouvrez la page dans une minute.") }));
        }
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [s.userId, id]);

  const copier = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      setCopie(t);
      window.setTimeout(() => setCopie(""), 2000);
    } catch {
      /* le presse-papiers peut être refusé : le texte reste lisible à l'écran */
    }
  };

  const noter = async () => {
    if (!offre) return;
    try {
      await creerCandidature({ offreId: offre.id, titre: offre.titre, employeur: offre.employeur, lieu: offre.lieu, url: offre.url, statut: "envoyee", envoyeeLe: aujourdhuiIso(new Date()) });
      setNotee(true);
    } catch {
      /* elle pourra être notée dans l'onglet Candidatures */
    }
  };

  const retour = (
    <Link href="/emploi?onglet=pays" className="inline-flex min-h-[44px] items-center gap-1 text-petit font-semibold text-green-700">
      <ArrowLeft aria-hidden size={16} /> Toutes les offres
    </Link>
  );

  if (!s.userId) return <div className="flex flex-col gap-3">{retour}<p className="text-petit text-ink-muted">Connectez-vous pour voir cette offre.</p></div>;
  if (etat === "en-cours")
    return (
      <div className="flex flex-col gap-3">
        {retour}
        <p className="flex items-center gap-2 text-petit text-ink-muted">
          <Loader2 aria-hidden size={16} className="animate-spin" /> Chargement de l&apos;offre…
        </p>
      </div>
    );
  if (etat !== "" || !offre)
    return (
      <div className="flex flex-col gap-3">
        {retour}
        <p className="text-petit text-ink-muted">{etat === "introuvable" ? "Cette offre n'existe plus. Elle a peut-être été retirée par sa source." : "L'offre n'a pas pu être chargée. Vérifiez votre connexion puis réessayez."}</p>
      </div>
    );

  const contacts = contactsDe(offre.resume);
  const pays = PAYS_LOCAUX[offre.pays] ?? offre.pays;

  return (
    <div className="flex flex-col gap-4">
      {retour}

      {offre.image ? (
        <a href={offre.image} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-carte border border-line bg-white" aria-label="Voir l'affiche en grand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={offre.image} alt={`Affiche de l'offre : ${offre.titre}`} className="mx-auto max-h-[80vh] w-full object-contain" />
        </a>
      ) : null}

      <Carte className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!offre.ouverte ? <Badge ton="rouge">Offre close</Badge> : null}
          {offre.dateLimite ? <Badge ton="jaune">Jusqu&apos;au {dateCourte(offre.dateLimite)}</Badge> : null}
          {notee ? <Badge ton="vert">Candidature notée</Badge> : null}
        </div>
        <h1 className="text-[22px] font-semibold leading-snug text-ink">{offre.titre}</h1>
        <ul className="flex flex-col gap-1 text-petit text-ink">
          <li className="font-semibold">{offre.employeur || "Employeur non précisé dans l'annonce"}</li>
          <li className="flex items-center gap-1.5 text-ink-muted">
            <MapPin aria-hidden size={15} className="shrink-0" /> {[offre.lieu, pays].filter(Boolean).join(" · ")}
          </li>
          {offre.publieeLe ? (
            <li className="flex items-center gap-1.5 text-ink-muted">
              <CalendarDays aria-hidden size={15} className="shrink-0" /> Publiée le {dateCourte(offre.publieeLe)}
              {offre.dateLimite ? ` · candidatures jusqu'au ${dateCourte(offre.dateLimite)}` : ""}
            </li>
          ) : null}
        </ul>
      </Carte>

      <Carte className="flex flex-col gap-2">
        <h2 className="text-[17px] font-semibold text-ink">L&apos;offre en détail</h2>
        {morceaux(offre.resume).length ? (
          morceaux(offre.resume).map((m) => (
            <p key={m} className="whitespace-pre-line text-petit leading-relaxed text-ink">
              {m}
            </p>
          ))
        ) : (
          <p className="text-petit text-ink-muted">L&apos;annonce ne donne pas plus de détails.</p>
        )}
      </Carte>

      <Carte className="flex flex-col gap-3">
        <h2 className="text-[17px] font-semibold text-ink">Comment postuler</h2>
        {contacts.emails.map((e) => (
          <div key={e} className="flex flex-wrap items-center gap-2">
            <a href={`mailto:${e}?subject=${encodeURIComponent(`Candidature – ${offre.titre}`)}`} className="bouton-vert inline-flex min-h-[44px] items-center gap-1.5 rounded-champ px-4 text-petit font-semibold">
              <Mail aria-hidden size={16} /> {e}
            </a>
            <button type="button" onClick={() => void copier(e)} className="inline-flex min-h-[44px] items-center gap-1 rounded-champ border border-line bg-white px-3 text-petit text-ink">
              {copie === e ? <Check aria-hidden size={16} /> : <Copy aria-hidden size={16} />} {copie === e ? "Copiée" : "Copier"}
            </button>
          </div>
        ))}
        {contacts.telephones.map((t) => (
          <div key={t} className="flex flex-wrap items-center gap-2">
            <a href={`tel:+${numeroComplet(t)}`} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-champ border border-line bg-white px-4 text-petit font-semibold text-ink">
              <Phone aria-hidden size={16} /> {t}
            </a>
            {estMobile(t) ? (
              <a href={lienWhatsApp(t)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-champ border border-green-600 bg-white px-4 text-petit font-semibold text-green-700">
                <MessageCircle aria-hidden size={16} /> WhatsApp
              </a>
            ) : null}
          </div>
        ))}
        {contacts.liens
          .filter((l) => l !== offre.url)
          .map((l) => (
            <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 break-all text-petit font-semibold text-green-700 underline">
              {l} <ArrowUpRight aria-hidden size={14} className="shrink-0" />
            </a>
          ))}
        {!sansPage(offre.url) ? (
          <a href={offre.url} target="_blank" rel="noopener noreferrer" className="bouton-or inline-flex min-h-[46px] items-center justify-center gap-1 rounded-champ px-4 text-[15px] font-semibold">
            Voir l&apos;annonce d&apos;origine et postuler <ArrowUpRight aria-hidden size={16} />
          </a>
        ) : null}
        {!contacts.emails.length && !contacts.telephones.length && sansPage(offre.url) ? (
          <p className="text-petit text-ink-muted">L&apos;annonce ne donne pas de contact écrit : suivez les indications de l&apos;affiche ci-dessus.</p>
        ) : null}
        <p className="text-petit text-ink-muted">
          Avant d&apos;envoyer : adaptez votre CV et votre lettre à cette offre (voir « Bien postuler » plus bas). Un CV universel envoyé partout est rarement retenu.
        </p>
        {!notee ? (
          <button type="button" onClick={() => void noter()} className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600">
            <Check aria-hidden size={16} /> J&apos;ai postulé : noter cette candidature
          </button>
        ) : null}
        <p className="text-mention text-ink-muted">Source : {SOURCES[offre.source] ?? "source publique"}</p>
      </Carte>

      <div className="flex items-start gap-3 rounded-champ border border-line bg-white p-3">
        <ShieldAlert aria-hidden size={20} className="mt-0.5 shrink-0 text-yellow-500" />
        <p className="text-petit text-ink-muted">
          <span className="font-semibold text-ink">Ne payez jamais pour être embauché.</span> Aucun vrai recruteur ne demande d&apos;argent pour un dossier, un entretien ou une formation obligatoire.
          Vérifiez que l&apos;entreprise existe (site, adresse, numéro) avant d&apos;envoyer vos papiers. De faux avis circulent au nom de grandes entreprises : seule leur page officielle fait foi.
        </p>
      </div>

      <section aria-labelledby="bien-postuler" className="flex flex-col gap-3">
        <h2 id="bien-postuler" className="flex items-center gap-2 text-[18px] font-semibold text-ink">
          <Sparkles aria-hidden size={18} className="text-yellow-500" /> Bien postuler à cette offre
        </h2>
        <Fiche fiche={fiche} />
      </section>
    </div>
  );
}

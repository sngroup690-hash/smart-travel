"use client";

// « Ce que je peux faire en attendant les offres d'emploi » (demande de Frank, 16/11/2026).
// 1. NOS formations, toujours en premier : l'atelier Smart Gain IA puis les formations en présentiel de Frank Simo,
//    lues en direct dans la base (vraies dates, vrais prix).
// 2. Les opportunités du pays de la personne (formations gratuites ou financées, bourses, emploi des jeunes, stages,
//    concours, création d'activité), puis celles ouvertes à toute l'Afrique. Chacune a sa source officielle et datée.
// Tout se règle dans /admin → Contenu → Opportunités.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Globe, MapPin, ShieldAlert, Sparkles, Users } from "lucide-react";
import { Badge, Carte, Puce, cx } from "@/components/ui/base";
import {
  compterParType,
  dansLePays,
  dateCourte,
  ETATS,
  lireOpportunites,
  nomType,
  prix,
  quand,
  TYPES,
  type MesOpportunites,
  type NotreFormation,
  type Opportunite,
  type TypeOpportunite,
} from "@/lib/travel/opportunites";
import { paysDepart } from "@/lib/travel/pays";
import { useSession } from "../Session";
import { OffresPays } from "./OffresPays";

/** `pays` : onglet « Dans mon pays » (offres et opportunités du pays) ; `attente` : onglet « En attendant » (offres, opportunités et formations). */
export function EnAttendant({ mode = "attente" }: { mode?: "attente" | "pays" }) {
  const s = useSession();
  const [mes, setMes] = useState<MesOpportunites | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [filtre, setFiltre] = useState<TypeOpportunite | "">("");

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    setEtat("en-cours");
    lireOpportunites()
      .then((m) => {
        if (!vivant) return;
        setMes(m);
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [s.userId, s.profilEnLigne]);

  const code = mes?.pays ?? s.reponses.paysDepart ?? null;
  const nomPays = paysDepart(code)?.nom ?? "";
  const nombres = useMemo(() => compterParType(mes?.opportunites ?? []), [mes]);
  const choisies = useMemo(() => (mes?.opportunites ?? []).filter((o) => !filtre || o.type === filtre), [mes, filtre]);
  const locales = choisies.filter((o) => o.local);
  const ailleurs = choisies.filter((o) => !o.local);

  if (etat === "en-cours" && !mes) return <div className="h-40 animate-pulse rounded-carte bg-line" aria-busy />;
  if (etat === "erreur" && !mes) return <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">Pas de connexion pour l&apos;instant. Réessayez dans un moment.</p>;
  if (!mes) return null;

  return (
    <div className="flex flex-col gap-4">
      {mode === "attente" ? (
      <div>
        <h2 className="text-[18px] font-semibold text-ink">Ce que je peux faire en attendant les offres d&apos;emploi</h2>
        <p className="mt-1 text-petit text-ink-muted">
          Une offre à l&apos;étranger peut prendre du temps. Pendant ce temps, avancez {dansLePays(code)} : vous formez, demandez une bourse, entrez dans un programme pour les jeunes, faites un stage, passez un concours ou lancez votre
          activité. Chaque opportunité vient d&apos;une source officielle, avec son lien.
        </p>
      </div>
      ) : null}

      {mode === "attente" && mes.nous.length ? (
        <section aria-labelledby="nos-formations" className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden size={18} className="shrink-0 text-yellow-500" />
            <h3 id="nos-formations" className="text-[16px] font-semibold text-ink">
              Nos formations, avec Frank Simo
            </h3>
          </div>
          <ul className="flex flex-col gap-3">
            {mes.nous.map((f) => (
              <li key={f.url}>
                <CarteNotreFormation f={f} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Les offres d'emploi du pays de la personne, triées selon son métier (demande de Frank, 19/11) */}
      <section aria-labelledby="offres-pays" className="flex flex-col gap-3">
        <h3 id="offres-pays" className="text-[16px] font-semibold text-ink">
          Les offres d&apos;emploi {dansLePays(code)}
        </h3>
        <OffresPays integre={mode === "attente"} />
      </section>

      {!mes.profil ? (
        <Carte className="flex flex-col gap-3">
          <p className="text-petit text-ink-muted">Répondez d&apos;abord au questionnaire de départ : les opportunités dépendent de votre pays.</p>
          <Link href="/projet" className="bouton-vert inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            Répondre au questionnaire
          </Link>
        </Carte>
      ) : (
        <section aria-labelledby="opportunites-pays" className="flex flex-col gap-3">
          <h3 id="opportunites-pays" className="text-[16px] font-semibold text-ink">
            Les autres opportunités {dansLePays(code)}
          </h3>
          {mes.opportunites.length ? (
            <div role="group" aria-label="Choisir un type d'opportunité" className="flex flex-wrap gap-2">
              <Puce active={filtre === ""} onClick={() => setFiltre("")}>
                Tout ({mes.opportunites.length})
              </Puce>
              {TYPES.filter((t) => nombres[t.code] > 0).map((t) => (
                <Puce key={t.code} active={filtre === t.code} onClick={() => setFiltre(t.code)}>
                  {t.pluriel} ({nombres[t.code]})
                </Puce>
              ))}
            </div>
          ) : (
            <Carte>
              <p className="text-petit text-ink-muted">
                Nous vérifions en ce moment les programmes officiels {dansLePays(code)}. Ils apparaîtront ici dès qu&apos;ils seront prêts.{mode === "attente" ? " En attendant, nos formations ci-dessus sont ouvertes." : ""}
              </p>
            </Carte>
          )}

          {locales.length ? (
            <div className="flex flex-col gap-3">
              <p className="flex items-center gap-1.5 text-mention font-semibold uppercase tracking-wide text-green-700">
                <MapPin aria-hidden size={14} /> {nomPays || "Votre pays"}
              </p>
              <ul className="flex flex-col gap-3">
                {locales.map((o) => (
                  <li key={o.id}>
                    <CarteOpportunite o={o} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {ailleurs.length ? (
            <div className="flex flex-col gap-3">
              <p className="flex items-center gap-1.5 text-mention font-semibold uppercase tracking-wide text-green-700">
                <Globe aria-hidden size={14} /> Ouvert à toute l&apos;Afrique et en ligne
              </p>
              <ul className="flex flex-col gap-3">
                {ailleurs.map((o) => (
                  <li key={o.id}>
                    <CarteOpportunite o={o} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {mes.opportunites.length && !choisies.length ? <p className="text-petit text-ink-muted">Rien de ce type pour l&apos;instant.</p> : null}
        </section>
      )}

      <p className="flex items-start gap-2 rounded-champ border border-line p-3 text-mention text-ink-muted">
        <ShieldAlert aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
        <span>
          Les programmes publics sont gérés par leurs organismes, pas par Smart TRAVEL. Lisez toujours les conditions sur la page officielle et méfiez-vous de quiconque vous demande de l&apos;argent pour y entrer.
          {mes.verifieLe ? ` Liste vérifiée le ${dateCourte(mes.verifieLe)}.` : ""}
        </span>
      </p>
    </div>
  );
}

function CarteNotreFormation({ f }: { f: NotreFormation }) {
  const [image, setImage] = useState(Boolean(f.image));
  const moment = quand(f);
  const appel = f.genre === "atelier" ? "Je m'inscris gratuitement" : f.genre === "presentiel" ? "Je réserve ma place" : "Je m'inscris";
  return (
    <Carte phare className="flex flex-col gap-3 overflow-hidden p-0">
      {image && f.image ? (
        // Image hébergée sur le site de la formation : si elle ne se charge pas, la carte reste lisible sans elle.
        // Les affiches portent du texte : elles sont montrées entières (jamais rognées), sur fond de nuit.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.image} alt="" loading="lazy" onError={() => setImage(false)} className="h-auto max-h-[380px] w-full bg-[#011A14] object-contain" />
      ) : null}
      <div className={cx("flex flex-col gap-2 px-4 pb-4", !image && "pt-4")}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge ton="jaune">{f.genre === "atelier" ? "Atelier en direct" : f.genre === "presentiel" ? "Formation en présentiel" : nomType("formation")}</Badge>
          {f.gratuit ? <Badge ton="vert">Gratuit</Badge> : null}
        </div>
        <h4 className="text-[17px] font-semibold leading-snug text-ink">{f.genre === "atelier" ? f.nomCourt : f.titre}</h4>
        {f.genre === "atelier" ? <p className="text-petit text-ink">« {f.titre} »</p> : null}
        {f.texte ? <p className="text-petit text-ink-muted">{f.texte}</p> : null}
        <ul className="flex flex-col gap-1 text-petit text-ink-muted">
          {moment ? (
            <li className="flex items-start gap-2">
              <CalendarDays aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
              <span>
                {moment}
                {f.duree ? ` · ${f.duree}` : ""}
              </span>
            </li>
          ) : null}
          {f.lieu ? (
            <li className="flex items-start gap-2">
              <MapPin aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
              <span>{f.lieu}</span>
            </li>
          ) : null}
          {f.genre === "presentiel" && (f.prixFcfa !== null || f.places) ? (
            <li className="flex items-start gap-2">
              <Users aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
              <span>
                {[f.prixFcfa !== null ? prix(f.prixFcfa) : "", f.places ? `${f.places} places` : ""].filter(Boolean).join(" · ")}
              </span>
            </li>
          ) : null}
        </ul>
        <a href={f.url} target="_blank" rel="noopener" className="bouton-or mt-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
          {appel} <ArrowUpRight aria-hidden size={18} />
        </a>
      </div>
    </Carte>
  );
}

function CarteOpportunite({ o }: { o: Opportunite }) {
  return (
    <article className="carte flex flex-col gap-2 rounded-carte p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge ton="vert">{nomType(o.type)}</Badge>
        {o.etat === "ouvert" ? <Badge ton="jaune">{ETATS.ouvert}</Badge> : <span className="text-mention text-ink-muted">{ETATS[o.etat]}</span>}
        {o.gratuit ? <span className="text-mention font-semibold text-green-700">Gratuit</span> : null}
      </div>
      <h4 className="text-[16px] font-semibold leading-snug text-ink">{o.titre}</h4>
      {o.organisme || o.lieu ? <p className="text-petit text-ink-muted">{[o.organisme, o.lieu].filter(Boolean).join(" · ")}</p> : null}
      {o.texte ? <p className="text-petit text-ink-muted">{o.texte}</p> : null}
      {o.public ? (
        <p className="text-petit text-ink-muted">
          <span className="font-medium text-ink">Pour qui : </span>
          {o.public}
        </p>
      ) : null}
      {o.dateLimite || o.periode ? (
        <p className="flex items-start gap-2 text-petit text-ink">
          <CalendarDays aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
          <span>{o.dateLimite ? `Date limite : ${dateCourte(o.dateLimite)}${o.periode ? ` · ${o.periode}` : ""}` : o.periode}</span>
        </p>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
        <a href={o.url} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[44px] items-center gap-1 rounded-champ px-4 text-petit font-semibold">
          Voir la page officielle <ArrowUpRight aria-hidden size={16} />
        </a>
        {o.verifieLe ? <span className="text-mention text-ink-muted">Vérifié le {dateCourte(o.verifieLe)}</span> : null}
      </div>
    </article>
  );
}

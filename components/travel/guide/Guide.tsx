"use client";

// Le guide d'une destination : un sommaire, puis les chapitres dans l'ordre d'un départ.
// Tout le contenu vient de la base (fonction tv_guide) : fermé, seul « L'essentiel » arrive jusqu'ici.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Bot, BookOpen, Briefcase, CheckCircle2, ClipboardList, FileDown, Lock, MapPinned, Plane, Plus, ShieldAlert } from "lucide-react";
import { Badge, Bouton, Carte, Puce, TitreCarte, cx } from "@/components/ui/base";
import { ecrire } from "@/lib/travel/devises";
import {
  chapitres,
  conseilsParLivre,
  auPays,
  dureeEnClair,
  duPays,
  lireGuide,
  nomDeSite,
  nomProjet,
  numeroMasque,
  parcoursParDefaut,
  toutesLesArnaques,
  toutesLesSources,
  type Guide as GuideType,
  type ParcoursGuide,
} from "@/lib/travel/guide";
import { destination as trouverDestination } from "@/lib/travel/pays";
import type { Projet } from "@/lib/travel/types";
import { Drapeau } from "../Drapeau";
import { useSession } from "../Session";
import { LienBillet } from "../agences/Champs";
import { CarteVerrou, LigneMontant, Puces, Source } from "./elements";
import { CarteGroupe } from "./Groupe";
import { Filigrane, PROTEGER, STYLE_IMPRESSION_BLOQUEE, useLectureSeule } from "./Protection";

function dateEnClair(jour: string | null): string {
  if (!jour) return "";
  const [a, m, j] = jour.slice(0, 10).split("-");
  return a && m && j ? `${j}/${m}/${a}` : jour;
}

/** Pour l'impression : couleurs claires, ni barre du haut ni onglets, chaque chapitre sur sa page si possible. */
const STYLE_IMPRESSION = `
@media print {
  :root { --bg:#ffffff; --white:#ffffff; --ink:#13201a; --ink-muted:#4b5750; --line:#d5ddd8; --carte-haut:#ffffff; --carte-bas:#ffffff; --lueur:transparent; --lueur-douce:transparent; --shadow:none; --green-700:#0b6b3a; --green-600:#0e8a4a; --green-100:#e6f4ec; }
  html, body { background:#ffffff !important; }
  nav, header, aside, [data-sans-impression] { display:none !important; }
  main { padding:0 !important; max-width:none !important; }
  .carte, .carte-phare { box-shadow:none !important; break-inside:avoid; }
  a { text-decoration:none !important; }
  section[data-chapitre] { break-before:page; }
  section[data-chapitre="essentiel"] { break-before:auto; }
}`;

function EnTeteChapitre({ id, numero, titre, Icone }: { id: string; numero: number; titre: string; Icone: typeof Plane }) {
  return (
    <h2 id={id} className="flex scroll-mt-24 items-center gap-3 font-titre text-[20px] font-semibold leading-tight text-ink">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
        <Icone aria-hidden size={18} />
      </span>
      <span className="min-w-0">
        <span className="block text-mention font-normal text-ink-muted">Chapitre {numero}</span>
        {titre}
      </span>
    </h2>
  );
}

// ---------------------------------------------------------------- Chapitre 1 : l'essentiel
function Essentiel({ g }: { g: GuideType }) {
  const pays = trouverDestination(g.destination.code);
  return (
    <div className="flex flex-col gap-3">
      <Carte className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-mention text-ink-muted">Langue des démarches</p>
          <p className="font-semibold text-ink">{pays?.langue ?? "—"}</p>
        </div>
        <div>
          <p className="text-mention text-ink-muted">Monnaie</p>
          <p className="font-semibold text-ink">{g.destination.devise}</p>
        </div>
        {g.vol ? (
          <div className="col-span-2">
            <p className="text-mention text-ink-muted">Billet d&apos;avion depuis {g.vol.depuis || "le Cameroun"} (aller simple, estimation)</p>
            <p className="montant font-semibold text-ink">{g.vol.min !== null ? `dès ${ecrire(g.vol.min, g.vol.devise)}` : "à confirmer"}</p>
            {g.vol.source ? <Source url={g.vol.source} /> : null}
            {/* Agences partenaires (session « agences », 16/11/2026). */}
            <LienBillet destination={g.destination.code} className="text-petit" />
          </div>
        ) : null}
      </Carte>
      <p className="text-petit text-ink-muted">{g.parcours.length > 1 ? `${g.parcours.length} façons de partir, selon votre projet :` : "Le parcours :"}</p>
      <ul className="flex flex-col gap-2">
        {g.parcours.map((p) => (
          <li key={p.projet} className="carte rounded-carte p-4">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-titre text-[16px] font-semibold text-ink">{nomProjet(p.projet)}</span>
              {g.monProjet === p.projet ? <Badge ton="vert">Votre projet</Badge> : null}
            </span>
            <span className="mt-1 block text-petit font-medium text-ink">{p.nomVisa}</span>
            <span className="mt-1 block text-petit leading-relaxed text-ink-muted">{p.resume}</span>
            <span className="mt-2 block text-mention text-ink-muted">{p.nbEtapes} étapes, de la préparation au départ</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- Chapitre 2 : avant le départ
function AvantDepart({ p }: { p: ParcoursGuide }) {
  const d = p.detail;
  const [ouvertes, setOuvertes] = useState<number[]>([1]);
  if (!d) return null;
  const montants = [
    d.preuveFonds ? { libelle: "Preuve de fonds", m: d.preuveFonds } : null,
    d.fraisVisa ? { libelle: "Frais de visa", m: d.fraisVisa } : null,
    ...d.autresFrais.map((m) => ({ libelle: "Autre frais", m })),
  ].filter((x): x is NonNullable<typeof x> => x !== null);
  return (
    <div className="flex flex-col gap-3">
      {!p.departExact ? <p className="text-mention text-ink-muted">Ce parcours a été établi au départ du Cameroun : vérifiez les points propres à votre pays auprès de l&apos;ambassade.</p> : null}
      <Carte>
        {/* Le nom du visa est souvent long : il s'affiche en entier, sur plusieurs lignes. */}
        <h3 className="mb-2 text-[16px] font-semibold leading-snug text-ink">{p.nomVisa}</h3>
        <p className="text-petit leading-relaxed text-ink-muted">{p.resume}</p>
      </Carte>

      {d.conditions.length ? (
        <Carte>
          <TitreCarte>Les conditions</TitreCarte>
          <Puces elements={d.conditions} />
        </Carte>
      ) : null}

      {montants.length ? (
        <Carte>
          <TitreCarte>Le budget</TitreCarte>
          <ul>
            {montants.map((x, i) => (
              <LigneMontant key={`${x.libelle}-${i}`} libelle={x.libelle} m={x.m} />
            ))}
          </ul>
        </Carte>
      ) : null}

      {d.delai || d.testLangue ? (
        <Carte className="flex flex-col gap-3">
          {d.delai ? (
            <div>
              <TitreCarte>Les délais</TitreCarte>
              <p className="text-petit text-ink">
                Délai officiel : <strong>{dureeEnClair(d.delai.officiel)}</strong>
                {d.delai.terrain ? (
                  <>
                    {" "}
                    · Constaté sur le terrain : <strong>{dureeEnClair(d.delai.terrain)}</strong>
                  </>
                ) : null}
              </p>
              {d.delai.detail ? <p className="mt-1 text-mention leading-relaxed text-ink-muted">{d.delai.detail}</p> : null}
              {d.delai.source ? <Source url={d.delai.source} /> : null}
            </div>
          ) : null}
          {d.testLangue ? (
            <div>
              <p className="font-semibold text-ink">Test de langue</p>
              <p className="mt-1 text-petit leading-relaxed text-ink-muted">{d.testLangue}</p>
              <Link href="/langues" className="mt-1 inline-flex min-h-[40px] items-center text-petit font-semibold text-green-700">
                S&apos;entraîner dans l&apos;académie de langues
              </Link>
            </div>
          ) : null}
        </Carte>
      ) : null}

      {d.etapes.length ? (
        <Carte>
          <TitreCarte droite={<span className="text-mention text-ink-muted">{d.etapes.length} étapes</span>}>Les étapes, dans l&apos;ordre</TitreCarte>
          <ol className="flex flex-col">
            {d.etapes.map((e) => {
              const ouverte = ouvertes.includes(e.ordre);
              return (
                <li key={e.ordre} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    aria-expanded={ouverte}
                    onClick={() => setOuvertes(ouverte ? ouvertes.filter((x) => x !== e.ordre) : [...ouvertes, e.ordre])}
                    className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-green-600 text-mention font-semibold text-green-700">{e.ordre}</span>
                    <span className="min-w-0 flex-1 text-petit font-semibold text-ink">{e.titre}</span>
                    <Plus aria-hidden size={18} className={cx("shrink-0 text-ink-muted transition-transform", ouverte && "rotate-45")} />
                  </button>
                  <div className={cx("flex-col gap-2 pb-3 pl-11", ouverte ? "flex" : "hidden print:flex")}>
                    {e.description ? <p className="text-petit leading-relaxed text-ink">{e.description}</p> : null}
                    {e.documents.length ? (
                      <div>
                        <p className="text-mention font-semibold text-ink-muted">Documents</p>
                        <Puces elements={e.documents} />
                      </div>
                    ) : null}
                    {e.ou ? (
                      <p className="text-mention text-ink-muted">
                        <strong className="text-ink">Où : </strong>
                        {e.ou}
                      </p>
                    ) : null}
                    {e.cout && e.cout.montant !== null ? (
                      <ul>
                        <LigneMontant libelle="Coût" m={e.cout} />
                      </ul>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </Carte>
      ) : null}

      {d.conseils.length ? (
        <Carte>
          <TitreCarte>Conseils du terrain</TitreCarte>
          <ul className="flex flex-col gap-3">
            {d.conseils.map((c) => (
              <li key={c.texte} className="flex flex-col gap-1">
                <span className="text-petit leading-relaxed text-ink">{c.texte}</span>
                {c.source ? <Source url={c.source} /> : null}
              </li>
            ))}
          </ul>
        </Carte>
      ) : null}
      {d.verifieLe ? <p className="text-mention text-ink-muted">Parcours vérifié le {dateEnClair(d.verifieLe)} sur les sites officiels.</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------- Le guide
export function Guide({ code }: { code: string }) {
  const s = useSession();
  const [g, setG] = useState<GuideType | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [tour, setTour] = useState(0);
  const [projet, setProjet] = useState<Projet | null>(null);

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    setEtat("en-cours");
    lireGuide(code)
      .then((x) => {
        if (!vivant) return;
        setG(x);
        setEtat(x ? "" : "erreur");
        setProjet((p) => p ?? (x ? parcoursParDefaut(x) : null));
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [code, s.userId, s.profilEnLigne, tour]);

  const liste = useMemo(() => (g ? chapitres(g) : []), [g]);
  // Lecture seule : le guide est ouvert (essai) mais pas encore payé.
  const lectureSeule = Boolean(g && g.ouvert && !g.telechargement);
  const masque = useLectureSeule(lectureSeule);
  const pays = trouverDestination(code);
  const nomPays = g?.destination.nom ?? pays?.nom ?? code;
  const nomGuide = `Le guide ${duPays(code, nomPays)}`;

  if (!g) {
    return (
      <div className="flex flex-col gap-4">
        <Link href="/guide" className="inline-flex min-h-[44px] items-center gap-2 text-petit font-semibold text-green-700" data-sans-impression>
          <ArrowLeft aria-hidden size={16} /> Tous les guides
        </Link>
        <h1 className="titre-lueur flex items-center gap-2 text-[24px]">
          <Drapeau code={code} taille={20} /> {nomGuide}
        </h1>
        <Carte>
          <p className="text-petit text-ink">{etat === "erreur" ? "Pas de connexion. Le guide s'affichera dès le retour du réseau." : "Ouverture du guide…"}</p>
          {etat === "erreur" ? (
            <Bouton variante="secondaire" className="mt-3" onClick={() => setTour((t) => t + 1)}>
              Réessayer
            </Bouton>
          ) : null}
        </Carte>
      </div>
    );
  }

  const choisi = g.parcours.find((p) => p.projet === projet) ?? g.parcours[0] ?? null;
  const arnaques = toutesLesArnaques(g);
  const erreursLivres = g.savoir.filter((x) => x.type !== "conseil");
  const livres = conseilsParLivre(g);
  const sources = toutesLesSources(g);
  const numero = (id: string) => liste.findIndex((c) => c.id === id) + 1;

  return (
    <article className={cx("relative flex flex-col gap-6", lectureSeule && "select-none")} {...(lectureSeule ? PROTEGER : {})}>
      <style>{g.telechargement ? STYLE_IMPRESSION : STYLE_IMPRESSION_BLOQUEE}</style>
      {lectureSeule ? <Filigrane texte={`${s.nom || s.email || "Smart TRAVEL"} · ${numeroMasque(s.telephone)} · lecture seule`} /> : null}
      {masque ? (
        <div role="status" className="fixed inset-0 z-50 flex items-center justify-center bg-bg p-8 text-center">
          <p className="max-w-[280px] text-petit leading-relaxed text-ink">Guide masqué. Revenez sur la page pour reprendre la lecture.</p>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <Link href="/guide" className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-semibold text-green-700" data-sans-impression>
          <ArrowLeft aria-hidden size={16} /> Tous les guides
        </Link>
        <p className="flex items-center gap-2 text-petit text-ink-muted">
          <BookOpen aria-hidden size={16} /> Guide Smart TRAVEL
        </p>
        <h1 className="titre-lueur flex items-center gap-2 text-[26px] leading-tight">
          <Drapeau code={g.destination.code} taille={22} /> {nomGuide}
        </h1>
        <p className="text-petit leading-relaxed text-ink-muted">
          Tout ce qu&apos;il faut savoir pour partir, de la première démarche aux premières semaines sur place, avec la source officielle de chaque chiffre.
          {g.destination.verifieLe ? ` Informations vérifiées le ${dateEnClair(g.destination.verifieLe)}.` : ""}
        </p>
        {lectureSeule ? (
          <p className="rounded-champ border border-line bg-white p-3 text-mention leading-relaxed text-ink-muted" data-sans-impression>
            <strong className="text-ink">Lecture seule pendant votre essai.</strong> Le téléchargement en PDF, la copie et les captures d&apos;écran sont réservés à la formule {g.formule?.nom ?? "Complet"}. Votre nom et votre numéro sont inscrits en filigrane sur le guide.
          </p>
        ) : null}
      </div>

      <Carte>
        <TitreCarte>Sommaire</TitreCarte>
        <ol className="flex flex-col">
          {liste.map((c, i) => (
            <li key={c.id} className="border-b border-line last:border-b-0">
              <a href={c.libre ? `#${c.id}` : "#verrou"} className="flex min-h-[52px] items-center gap-3 py-2">
                <span className={cx("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-mention font-semibold", c.libre ? "bg-green-100 text-green-700" : "border border-line text-ink-muted")}>
                  {c.libre ? i + 1 : <Lock aria-hidden size={13} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx("block text-petit font-semibold", c.libre ? "text-ink" : "text-ink-muted")}>{c.titre}</span>
                  <span className="block text-mention text-ink-muted">{c.contenu}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </Carte>

      <section data-chapitre="essentiel" className="flex flex-col gap-3">
        <EnTeteChapitre id="essentiel" numero={1} titre="L'essentiel" Icone={Plane} />
        <Essentiel g={g} />
      </section>

      {!g.ouvert ? (
        <div id="verrou" className="flex scroll-mt-24 flex-col gap-4">
          <CarteVerrou formule={g.formule} nomGuide={nomGuide} seuil={g.parrainageSeuil} />
          <CarteGroupe g={g} ouPays={auPays(g.destination.code, g.destination.nom)} />
        </div>
      ) : (
        <>
          {choisi ? (
            <section data-chapitre="depart" className="flex flex-col gap-3">
              <EnTeteChapitre id="depart" numero={numero("depart")} titre="Avant le départ : votre visa" Icone={ClipboardList} />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Choisir le projet" data-sans-impression>
                {g.parcours.map((p) => (
                  <Puce key={p.projet} active={p.projet === choisi.projet} onClick={() => setProjet(p.projet)}>
                    {nomProjet(p.projet)}
                  </Puce>
                ))}
              </div>
              <p className="hidden text-petit font-semibold text-ink print:block">Projet : {nomProjet(choisi.projet)}</p>
              <AvantDepart key={choisi.projet} p={choisi} />
            </section>
          ) : null}

          {g.installation.length ? (
            <section data-chapitre="arrivee" className="flex flex-col gap-3">
              <EnTeteChapitre id="arrivee" numero={numero("arrivee")} titre={liste.find((c) => c.id === "arrivee")?.titre ?? "À l'arrivée"} Icone={MapPinned} />
              <ol className="flex flex-col gap-2">
                {g.installation.map((i, n) => (
                  <li key={i.titre || n} className="carte rounded-carte p-4">
                    <p className="flex items-start gap-2 font-semibold text-ink">
                      <CheckCircle2 aria-hidden size={18} className="mt-0.5 shrink-0 text-green-700" /> {i.titre || `Démarche ${n + 1}`}
                    </p>
                    <p className="mt-1 text-petit leading-relaxed text-ink">{i.texte}</p>
                    {i.source ? <Source url={i.source} /> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {g.cv || g.portails.length ? (
            <section data-chapitre="travail" className="flex flex-col gap-3">
              <EnTeteChapitre id="travail" numero={numero("travail")} titre="Trouver du travail" Icone={Briefcase} />
              {g.cv ? (
                <Carte>
                  <TitreCarte>Le CV à la forme du pays</TitreCarte>
                  <p className="mb-2 text-petit font-medium text-ink">{g.cv.format}</p>
                  <Puces elements={g.cv.regles} />
                  {g.cv.source ? <Source url={g.cv.source} /> : null}
                  <Link href="/cv" className="mt-2 inline-flex min-h-[40px] items-center text-petit font-semibold text-green-700" data-sans-impression>
                    Faire mon CV à cette forme
                  </Link>
                </Carte>
              ) : null}
              {g.portails.length ? (
                <Carte>
                  <TitreCarte>Les sites d&apos;emploi sérieux</TitreCarte>
                  <ul className="flex flex-col gap-3">
                    {g.portails.map((p) => (
                      <li key={p.url} className="flex flex-col gap-0.5">
                        <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-700 underline-offset-2 hover:underline">
                          {p.nom}
                        </a>
                        <span className="text-mention text-ink-muted">{nomDeSite(p.url)}</span>
                        {p.note ? <span className="text-petit leading-relaxed text-ink">{p.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                </Carte>
              ) : null}
            </section>
          ) : null}

          <section data-chapitre="pieges" className="flex flex-col gap-3">
            <EnTeteChapitre id="pieges" numero={numero("pieges")} titre="Erreurs et arnaques à éviter" Icone={ShieldAlert} />
            {choisi?.detail?.motifsRefus.length ? (
              <Carte>
                <TitreCarte>Pourquoi un visa {nomProjet(choisi.projet).toLowerCase()} est refusé</TitreCarte>
                <Puces elements={choisi.detail.motifsRefus} ton="alerte" />
              </Carte>
            ) : null}
            {arnaques.length ? (
              <Carte>
                <TitreCarte>
                  <span className="flex items-center gap-2">
                    <AlertTriangle aria-hidden size={18} className="text-yellow-500" /> Les arnaques connues
                  </span>
                </TitreCarte>
                <Puces elements={arnaques} ton="alerte" />
              </Carte>
            ) : null}
            {erreursLivres.length ? (
              <Carte>
                <TitreCarte>Les erreurs que Frank voit le plus</TitreCarte>
                <Puces elements={erreursLivres.map((x) => x.texte)} ton="alerte" />
              </Carte>
            ) : null}
          </section>

          {livres.length ? (
            <section data-chapitre="conseils" className="flex flex-col gap-3">
              <EnTeteChapitre id="conseils" numero={numero("conseils")} titre="Les conseils de Frank Simo" Icone={BookOpen} />
              {livres.map((l) => (
                <Carte key={l.livre}>
                  <p className="mb-2 text-mention text-ink-muted">
                    Tirés du livre <strong className="text-ink">« {l.livre} »</strong>
                  </p>
                  <Puces elements={l.conseils.map((c) => c.texte)} />
                </Carte>
              ))}
            </section>
          ) : null}

          <section data-chapitre="verifier" className="flex flex-col gap-3">
            <EnTeteChapitre id="verifier" numero={numero("verifier")} titre="À vérifier avant de partir" Icone={CheckCircle2} />
            {g.incertains.length ? (
              <Carte>
                <TitreCarte>Ce qui peut encore changer</TitreCarte>
                <p className="mb-2 text-mention leading-relaxed text-ink-muted">Ces points n&apos;étaient pas encore publiés ou confirmés au jour de la vérification. Regardez la source officielle juste avant votre dépôt.</p>
                <Puces elements={g.incertains} />
              </Carte>
            ) : null}
            {sources.length ? (
              <Carte>
                <TitreCarte droite={<span className="text-mention text-ink-muted">{sources.length}</span>}>Toutes les sources</TitreCarte>
                <ul className="flex flex-col gap-1">
                  {sources.map((u) => (
                    <li key={u} className="min-w-0 break-words">
                      <Source url={u} libelle={nomDeSite(u)} />
                    </li>
                  ))}
                </ul>
              </Carte>
            ) : null}
          </section>

          <CarteGroupe g={g} ouPays={auPays(g.destination.code, g.destination.nom)} />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-sans-impression>
            {g.telechargement ? (
              <Bouton variante="secondaire" onClick={() => window.print()}>
                <FileDown aria-hidden size={18} /> Enregistrer en PDF
              </Bouton>
            ) : (
              <Link href="/abonnement" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink-muted">
                <Lock aria-hidden size={16} /> PDF réservé à la formule {g.formule?.nom ?? "Complet"}
              </Link>
            )}
            <Link href="/conseiller" className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
              <Bot aria-hidden size={18} /> Poser une question
            </Link>
          </div>
        </>
      )}
      <p className="text-center text-mention text-ink-muted">Smart TRAVEL vous aide à préparer votre dossier : nous ne sommes ni une ambassade ni un cabinet d&apos;avocats, et aucun visa n&apos;est garanti.</p>
    </article>
  );
}

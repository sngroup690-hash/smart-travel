"use client";

// Onglet « Dans mon pays » : les offres d'emploi du pays choisi (Cameroun, Côte d'Ivoire, Sénégal…) et les missions freelance,
// rangées par pays, chacune avec sa source et le lien de l'annonce d'origine.
// Pour chaque offre, la fiche « Bien postuler » : l'entreprise (ce qu'Internet en dit, avec les sources), ce qu'elle cherche,
// l'employé type, et comment adapter SON CV et SA lettre à CETTE offre. Jamais de CV universel.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Building2, Check, ChevronDown, ChevronUp, FileText, Loader2, Search, ShieldAlert, Sparkles } from "lucide-react";
import { SEUIL_POUR_VOUS, classerOffre } from "@/lib/travel/carriere";
import { Badge, Carte, cx } from "@/components/ui/base";
import { dateCourte } from "@/lib/travel/conseiller";
import { aujourdhuiIso, creerCandidature, lireFiche, lireOffresPays, PAYS_LOCAUX, SOURCES, type FicheOffre, type OffreLocale, type OffresPays as Donnees } from "@/lib/travel/emploi";
import { useSession } from "../Session";
import { useCarriere } from "../useCarriere";
import { NoteCv } from "./NoteCv";

const message = (e: unknown, defaut: string): string => (e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : defaut);

/** Une offre sans page en ligne (affiche) garde notre adresse : on n'affiche alors pas « Voir l'annonce », les coordonnées sont dans le texte. */
const sansPage = (url: string) => /^https:\/\/travel\.smartbookcm\.com\//.test(url);
/** Dans « En attendant », on montre les premières offres, puis un lien vers l'onglet complet. */
const MONTREES_INTEGRE = 6;
/** Jusqu'à 120 offres par pays : on en montre 15, puis 15 de plus à la demande (téléphones moyens). */
const PAR_PAGE = 15;

/** `integre` : version courte placée dans l'onglet « En attendant ». */
export function OffresPays({ integre = false }: { integre?: boolean }) {
  const s = useSession();
  const [pays, setPays] = useState<string | null>(null);
  const [mot, setMot] = useState("");
  const [ville, setVille] = useState("");
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [ouverte, setOuverte] = useState<string>("");
  const [fiches, setFiches] = useState<Record<string, FicheOffre | "en-cours" | { erreur: string }>>({});
  const [notees, setNotees] = useState<Record<string, boolean>>({});
  const [montrees, setMontrees] = useState(PAR_PAGE);
  const profil = useCarriere();
  const metierProfil = profil.carriere.metier;

  const charger = useCallback(async (p: string | null, m: string, v = "") => {
    setEtat("en-cours");
    try {
      const d = await lireOffresPays(p, m, v);
      setDonnees(d);
      setMontrees(PAR_PAGE);
      setEtat("");
    } catch {
      setEtat("erreur");
    }
  }, []);

  useEffect(() => {
    if (!s.userId) return;
    setVille("");
    void charger(pays, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.userId, pays]);

  const ouvrirFiche = async (o: OffreLocale) => {
    if (ouverte === o.id) return setOuverte("");
    setOuverte(o.id);
    if (fiches[o.id] && !("erreur" in (fiches[o.id] as object))) return;
    setFiches((f) => ({ ...f, [o.id]: "en-cours" }));
    try {
      const fiche = await lireFiche(o.id, o);
      setFiches((f) => ({ ...f, [o.id]: fiche }));
    } catch (e) {
      setFiches((f) => ({ ...f, [o.id]: { erreur: message(e, "La fiche n'a pas pu être préparée. Réessayez.") } }));
    }
  };

  const noter = async (o: OffreLocale) => {
    try {
      await creerCandidature({ offreId: o.id, titre: o.titre, employeur: o.employeur, lieu: o.lieu, url: o.url, statut: "envoyee", envoyeeLe: aujourdhuiIso(new Date()) });
      setNotees((n) => ({ ...n, [o.id]: true }));
    } catch {
      /* la candidature pourra être notée dans l'onglet Candidatures */
    }
  };

  if (!s.userId) return <p className="text-petit text-ink-muted">Connectez-vous pour voir les offres de votre pays.</p>;

  const paysActuel = donnees?.pays ?? pays ?? "CM";
  const nomVille = donnees?.villes.find((v) => v.cle === ville)?.nom;
  const nomLieu = nomVille ? `${nomVille} (${PAYS_LOCAUX[paysActuel] ?? paysActuel})` : (PAYS_LOCAUX[paysActuel] ?? paysActuel);
  const cachees = donnees ? Math.max(0, donnees.total - donnees.offres.length) : 0;
  const offres = donnees ? (integre ? donnees.offres.slice(0, MONTREES_INTEGRE) : donnees.offres.slice(0, montrees)) : [];
  const restantes = donnees && !integre ? Math.max(0, donnees.offres.length - montrees) : 0;
  const ctx = { metier: metierProfil, competences: profil.carriere.competences, langues: s.reponses.langues };

  return (
    <div className="flex flex-col gap-4">
      {integre ? (
        <p className="text-petit text-ink-muted">
          Les offres de votre pays, celles qui correspondent à votre métier en premier. Pour chacune, ouvrez « Bien postuler » : un CV et une lettre adaptés à cette offre, jamais un CV universel.
        </p>
      ) : (
      <Carte className="flex flex-col gap-2">
        <h2 className="text-[17px] font-semibold text-ink">Les offres d&apos;emploi dans votre pays</h2>
        <p className="text-petit text-ink-muted">
          Pour ceux qui veulent travailler chez eux pendant qu&apos;ils préparent leur départ, ou tout de suite. Les offres viennent de sources publiques nommées sous chaque annonce et se mettent à jour
          plusieurs fois par jour.
        </p>
        <div className="flex items-start gap-3 rounded-champ border border-green-600/40 bg-green-50 p-3">
          <FileText aria-hidden size={20} className="mt-0.5 shrink-0 text-green-700" />
          <p className="text-petit text-ink">
            <span className="font-semibold">Un CV par offre, jamais un CV universel.</span> Pour chaque offre, adaptez votre CV, votre lettre de motivation et votre message à ce que cette entreprise
            cherche. Ouvrez « Bien postuler » sous l&apos;offre : nous préparons la fiche de l&apos;entreprise et les conseils pour cette offre précise.
          </p>
        </div>
      </Carte>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choisir le pays">
        {(donnees?.paysDispo.length ? donnees.paysDispo : [{ code: paysActuel, n: donnees?.total ?? 0 }]).map((p) => (
          <button
            key={p.code}
            type="button"
            role="tab"
            aria-selected={p.code === paysActuel}
            onClick={() => setPays(p.code)}
            className={cx("min-h-[48px] rounded-full border px-3 text-petit font-medium", p.code === paysActuel ? "border-green-600 bg-green-600 text-white" : "border-line bg-white text-ink hover:border-green-600")}
          >
            {PAYS_LOCAUX[p.code] ?? p.code} <span className="opacity-75">· {p.n}</span>
          </button>
        ))}
      </div>

      {donnees?.villes.length ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-mention font-semibold text-ink-muted">Ville</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Choisir la ville">
            {[{ cle: "", nom: "Toutes les villes", n: 0 }, ...donnees.villes].map((v) => (
              <button
                key={v.cle || "toutes"}
                type="button"
                role="tab"
                aria-selected={v.cle === ville}
                onClick={() => {
                  setVille(v.cle);
                  void charger(paysActuel, mot, v.cle);
                }}
                className={cx("min-h-[48px] shrink-0 rounded-full border px-3 text-petit font-medium", v.cle === ville ? "border-[#FFD400] bg-[#FFD400] text-[#011A14]" : "border-line bg-white text-ink hover:border-green-600")}
              >
                {v.nom}
                {v.n ? <span className="opacity-75"> · {v.n}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Filtres clairs : pays, ville, puis métier (celui du profil en un geste). */}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void charger(paysActuel, mot, ville);
        }}
      >
        <label className="sr-only" htmlFor="mot-pays">Métier ou mot</label>
        <input id="mot-pays" value={mot} onChange={(e) => setMot(e.target.value)} placeholder="Métier ou mot : comptable, chauffeur, stage…" className="min-h-[48px] flex-1 rounded-champ border border-line bg-white px-3 text-[15px] text-ink" />
        <button type="submit" className="bouton-vert inline-flex min-h-[48px] items-center gap-1 rounded-champ px-4 text-petit font-semibold">
          <Search aria-hidden size={16} /> Chercher
        </button>
      </form>
      {metierProfil && metierProfil.length >= 3 && mot.trim().toLowerCase() !== metierProfil.toLowerCase() ? (
        <button
          type="button"
          onClick={() => {
            setMot(metierProfil);
            void charger(paysActuel, metierProfil, ville);
          }}
          className="touche inline-flex min-h-[48px] items-center gap-2 self-start rounded-full border border-green-600 bg-green-100 px-4 text-petit font-semibold text-ink"
        >
          <Sparkles aria-hidden size={16} className="shrink-0 text-green-700" /> Mon métier : {metierProfil}
        </button>
      ) : null}
      {mot.trim() ? (
        <button
          type="button"
          onClick={() => {
            setMot("");
            void charger(paysActuel, "", ville);
          }}
          className="min-h-[48px] self-start px-1 text-petit font-medium text-green-700 underline"
        >
          Effacer « {mot.trim()} » et voir toutes les offres
        </button>
      ) : null}

      {etat === "en-cours" ? (
        <p className="flex items-center gap-2 text-petit text-ink-muted">
          <Loader2 aria-hidden size={16} className="animate-spin" /> Chargement des offres…
        </p>
      ) : null}
      {etat === "erreur" ? <p className="text-petit text-danger">Les offres n&apos;ont pas pu être chargées. Vérifiez votre connexion puis réessayez.</p> : null}

      {donnees && etat === "" ? (
        <>
          <h3 className="text-[16px] text-ink">
            {donnees.total > 0 ? `${donnees.total} offre${donnees.total > 1 ? "s" : ""} · ${nomLieu}` : `Aucune offre pour l'instant · ${nomLieu}`}
          </h3>
          {donnees.total === 0 ? (
            <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">
              {mot.trim() || ville ? "Essayez un mot plus simple, ou une autre ville : les nouvelles offres arrivent plusieurs fois par jour." : "Les nouvelles offres de ce pays arrivent plusieurs fois par jour. Revenez bientôt, ou regardez un autre pays ci-dessus."}
            </p>
          ) : null}
          <ul className="liste-legere flex flex-col gap-3">
            {offres.map((o) => {
              const fiche = fiches[o.id];
              const pourVous = o.pourMoi || classerOffre(o, ctx).score >= SEUIL_POUR_VOUS;
              return (
                <li key={o.id} className="carte flex flex-col gap-2 rounded-carte p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {pourVous ? <Badge ton="vert">Pour vous</Badge> : null}
                    {o.nouvelle ? <Badge ton="vert">Nouvelle</Badge> : null}
                    {o.dateLimite ? <Badge ton="jaune">Jusqu&apos;au {dateCourte(o.dateLimite)}</Badge> : null}
                    {notees[o.id] ? <Badge ton="vert">Candidature notée</Badge> : null}
                  </div>
                  <Link href={`/emploi/offre/${o.id}`} className="flex gap-3 rounded-champ hover:bg-green-50/60">
                    {o.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.image} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-champ border border-line bg-white object-cover" />
                    ) : null}
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="text-[16px] font-semibold leading-snug text-ink underline-offset-2 hover:underline">{o.titre}</span>
                      <span className="text-petit text-ink-muted">{[o.employeur, o.lieu].filter(Boolean).join(" · ") || "Employeur non précisé dans l'annonce"}</span>
                    </span>
                  </Link>
                  {o.resume ? <p className="line-clamp-3 text-petit text-ink-muted">{o.resume}</p> : null}
                  <p className="text-mention text-ink-muted">
                    Source : {SOURCES[o.source] ?? "source publique"}
                    {o.publieeLe ? ` · publiée le ${dateCourte(o.publieeLe)}` : ""}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Link href={`/emploi/offre/${o.id}`} className="bouton-vert inline-flex min-h-[48px] items-center gap-1 rounded-champ px-4 text-petit font-semibold">
                      Voir l&apos;offre en entier <ArrowUpRight aria-hidden size={16} />
                    </Link>
                    {!sansPage(o.url) ? (
                      <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] items-center gap-1 rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600">
                        Annonce d&apos;origine <ArrowUpRight aria-hidden size={16} />
                      </a>
                    ) : null}
                    <button type="button" aria-expanded={ouverte === o.id} onClick={() => void ouvrirFiche(o)} className="bouton-or inline-flex min-h-[48px] items-center gap-1 rounded-champ px-4 text-petit font-semibold">
                      <Sparkles aria-hidden size={16} /> Bien postuler {ouverte === o.id ? <ChevronUp aria-hidden size={16} /> : <ChevronDown aria-hidden size={16} />}
                    </button>
                    {!notees[o.id] ? (
                      <button type="button" onClick={() => void noter(o)} className="inline-flex min-h-[48px] items-center gap-1 rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600">
                        <Check aria-hidden size={16} /> J&apos;ai postulé
                      </button>
                    ) : null}
                  </div>
                  {ouverte === o.id ? <Fiche fiche={fiche} titre={o.titre} /> : null}
                </li>
              );
            })}
          </ul>
          {restantes > 0 ? (
            <button type="button" onClick={() => setMontrees((n) => n + PAR_PAGE)} className="touche inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
              <ChevronDown aria-hidden size={18} /> Voir {Math.min(PAR_PAGE, restantes)} offre{Math.min(PAR_PAGE, restantes) > 1 ? "s" : ""} de plus <span className="font-normal text-ink-muted">({restantes} restantes)</span>
            </button>
          ) : null}
          {integre && donnees.offres.length > MONTREES_INTEGRE ? (
            <a href="/emploi?onglet=pays" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
              Voir les {donnees.offres.length} offres de mon pays
            </a>
          ) : null}
          {cachees > 0 && !integre ? (
            <Carte className="flex flex-col gap-2">
              <p className="text-petit text-ink-muted">
                {cachees} autre{cachees > 1 ? "s" : ""} offre{cachees > 1 ? "s" : ""} dans ce pays. Elles s&apos;ouvrent avec la formule Complet.
              </p>
              <Link href="/abonnement" className="bouton-or inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
                Voir les formules
              </Link>
            </Carte>
          ) : null}
        </>
      ) : null}

      <div className="flex items-start gap-3 rounded-champ border border-line bg-white p-3">
        <ShieldAlert aria-hidden size={20} className="mt-0.5 shrink-0 text-yellow-500" />
        <p className="text-petit text-ink-muted">
          <span className="font-semibold text-ink">Ne payez jamais pour être embauché.</span> Aucun vrai recruteur ne demande d&apos;argent pour un dossier, un entretien ou une formation obligatoire.
          Nous écartons les annonces qui en demandent, mais vérifiez toujours que l&apos;entreprise existe (site, adresse, numéro) avant d&apos;envoyer vos papiers. De faux avis circulent au nom de grandes
          entreprises : seule leur page officielle fait foi.
        </p>
      </div>
    </div>
  );
}

function Liste({ titre, points }: { titre: string; points: string[] }) {
  if (!points.length) return null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-petit font-semibold text-ink">{titre}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-petit text-ink-muted">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </div>
  );
}

export function Fiche({ fiche, titre = "" }: { fiche: FicheOffre | "en-cours" | { erreur: string } | undefined; titre?: string }) {
  if (!fiche || fiche === "en-cours")
    return (
      <p className="flex items-center gap-2 rounded-champ bg-green-50 p-3 text-petit text-ink-muted">
        <Loader2 aria-hidden size={16} className="animate-spin" /> Nous cherchons des informations sur l&apos;entreprise et préparons vos conseils pour cette offre (jusqu&apos;à une minute)…
      </p>
    );
  if ("erreur" in fiche) return <p className="rounded-champ bg-red-50 p-3 text-petit text-danger">{fiche.erreur}</p>;
  const e = fiche.entreprise;
  return (
    <div className="flex flex-col gap-3 rounded-champ border border-green-600/30 bg-green-50/60 p-3">
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <Building2 aria-hidden size={18} className="text-green-700" /> L&apos;entreprise{e?.nom ? ` : ${e.nom}` : ""}
        </p>
        {e?.trouve ? (
          <>
            {e.resume ? <p className="text-petit text-ink">{e.resume}</p> : null}
            <ul className="flex flex-col gap-0.5 text-petit text-ink-muted">
              {e.activite ? <li>Activité : {e.activite}</li> : null}
              {e.creation ? <li>Création : {e.creation}</li> : null}
              {e.taille ? <li>Taille : {e.taille}</li> : null}
              {e.implantation ? <li>Présence : {e.implantation}</li> : null}
              {e.valeurs.length ? <li>Ce qu&apos;elle met en avant : {e.valeurs.join(", ")}</li> : null}
              {e.adresse ? (
                <li>
                  Adresse : {e.adresse.texte}
                  {e.adresse.source ? (
                    <>
                      {" "}(<a href={e.adresse.source} target="_blank" rel="noopener noreferrer" className="underline">{e.adresse.source.split("/")[2]}</a>)
                    </>
                  ) : null}
                </li>
              ) : null}
              {e.telephone ? (
                <li>
                  Téléphone : <a href={`tel:${e.telephone.texte.replace(/[^\d+]/g, "")}`} className="underline">{e.telephone.texte}</a>
                  {e.telephone.source ? (
                    <>
                      {" "}(<a href={e.telephone.source} target="_blank" rel="noopener noreferrer" className="underline">{e.telephone.source.split("/")[2]}</a>)
                    </>
                  ) : null}
                </li>
              ) : null}
              {e.site ? (
                <li>
                  Site : <a href={e.site} target="_blank" rel="noopener noreferrer" className="underline">{e.site.replace(/^https:\/\//, "").replace(/\/$/, "")}</a>
                </li>
              ) : null}
            </ul>
            <Liste titre="Actualités trouvées" points={e.actualites} />
            {e.sources.length ? (
              <p className="text-mention text-ink-muted">
                Sources :{" "}
                {e.sources.map((u, i) => (
                  <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="underline">
                    {u.split("/")[2]}
                    {i < e.sources.length - 1 ? ", " : ""}
                  </a>
                ))}
              </p>
            ) : null}
          </>
        ) : (
          // Règle de Frank (19/11) : on ne demande jamais au candidat de vérifier lui-même ; on dit où Smart Travel a cherché.
          <p className="text-petit text-ink-muted">
            {e?.sourcesCherchees.length
              ? `Smart Travel a cherché cette entreprise sur ${e.sourcesCherchees.join(", ")} : aucune information publique n'existe à son sujet pour l'instant. Les contacts pour postuler sont dans l'annonce ci-dessus.`
              : "Smart Travel recherche en ce moment cette entreprise sur le web, les cartes et les réseaux sociaux. Rouvrez la page dans quelques minutes pour voir ce qui a été trouvé."}
          </p>
        )}
        {e?.reseaux.length ? (
          <div className="flex flex-col gap-1">
            <p className="text-petit font-semibold text-ink">Ses comptes sur les réseaux</p>
            <div className="flex flex-wrap gap-2">
              {e.reseaux.map((r) => (
                <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] items-center gap-1 rounded-full border border-green-600/40 bg-white px-3 text-petit font-medium text-green-700">
                  {r.plateforme} <ArrowUpRight aria-hidden size={14} />
                </a>
              ))}
            </div>
            <p className="text-mention text-ink-muted">Regardez ses dernières publications : vous comprendrez mieux ce qu&apos;elle fait et comment en parler dans votre lettre.</p>
          </div>
        ) : null}
      </div>
      <Liste titre="Ce que l'entreprise cherche" points={fiche.cherche} />
      {fiche.employeType ? (
        <div className="flex flex-col gap-1">
          <p className="text-petit font-semibold text-ink">L&apos;employé type qu&apos;elle aimerait</p>
          <p className="text-petit text-ink-muted">{fiche.employeType}</p>
        </div>
      ) : null}
      {/* Note du CV pour cette offre, avec la correction en un clic (19/11/2026). */}
      <NoteCv motsCles={fiche.motsCles} titre={titre} />
      {fiche.motsCles.length ? (
        <div className="flex flex-col gap-1">
          <p className="text-petit font-semibold text-ink">Les mots de l&apos;annonce à reprendre dans votre CV</p>
          <div className="flex flex-wrap gap-1.5">
            {fiche.motsCles.map((m) => (
              <span key={m} className="rounded-full border border-green-600/40 bg-white px-2 py-0.5 text-mention text-ink">
                {m}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <Liste titre="Votre CV pour cette offre" points={fiche.cv} />
      <Liste titre="Votre lettre de motivation pour cette offre" points={fiche.lettre} />
      {fiche.objetMail ? <p className="text-petit text-ink-muted"><span className="font-semibold text-ink">Objet du mail conseillé :</span> {fiche.objetMail}</p> : null}
      <Liste titre="Questions probables à l'entretien" points={fiche.entretien} />
      <Liste titre="À vérifier avant d'envoyer vos papiers" points={fiche.vigilance} />
      <Link href="/emploi?onglet=cv" className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-1 rounded-champ px-4 text-petit font-semibold">
        <FileText aria-hidden size={16} /> Adapter mon CV à cette offre
      </Link>
    </div>
  );
}

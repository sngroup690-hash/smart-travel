"use client";

// Les offres d'emploi (ou les formations en alternance) qui correspondent à la personne.
// Chaque offre vient d'une source publique nommée et garde le lien vers l'annonce d'origine.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bell, BellOff, Bookmark, BookmarkCheck, Check, ChevronDown, Search, ShieldAlert, Sparkles, X } from "lucide-react";
import { Badge, Bouton, Carte, TitreCarte, cx } from "@/components/ui/base";
import { SEUIL_POUR_VOUS, contexteUtile, rangerPourMoi } from "@/lib/travel/carriere";
import { dateCourte } from "@/lib/travel/conseiller";
import {
  activerNotifications,
  aujourdhuiIso,
  couperNotifications,
  creerCandidature,
  essayerNotification,
  etatNotifications,
  LANGUES_ANNONCE,
  lireOffres,
  lirePortails,
  marquerOffre,
  PAYS_AVEC_OFFRES,
  reglerAlertes,
  reglerRecherche,
  SOURCES,
  type EtatNotifications,
  type Genre,
  type MesOffres,
  type Offre,
} from "@/lib/travel/emploi";
import { destination as trouverDestination } from "@/lib/travel/pays";
import { useSession } from "../Session";
import { useCarriere } from "../useCarriere";

/** Offres montrées d'un coup : la liste s'allonge à la demande (téléphones moyens). */
const PAR_PAGE = 10;
type Filtre = "toutes" | "pour-vous" | "nouvelles" | "gardees";

const message = (e: unknown, defaut: string): string => (e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : defaut);

/** `apercu` : données fournies d'avance (contrôle de l'écran sans compte) ; rien n'est alors lu en base. */
export function Offres({ genre, apercu }: { genre: Genre; apercu?: MesOffres }) {
  const s = useSession();
  const [mes, setMes] = useState<MesOffres | null>(apercu ?? null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">(apercu ? "" : "en-cours");
  const [metier, setMetier] = useState("");
  const [recherche, setRecherche] = useState(false);
  const [info, setInfo] = useState("");
  const [erreur, setErreur] = useState("");
  const [portails, setPortails] = useState<{ nom: string; url: string; note: string }[]>([]);
  const [notifs, setNotifs] = useState<EtatNotifications>("inactives");
  const [action, setAction] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("toutes");
  const [montrees, setMontrees] = useState(PAR_PAGE);
  const profil = useCarriere();
  const metierProfil = profil.carriere.metier;
  // Le métier du profil remplit la recherche quand elle est encore vide (on ne redemande pas ce qu'on sait).
  useEffect(() => {
    if (metierProfil && !mes?.sansDiplome) setMetier((avant) => avant || metierProfil);
  }, [metierProfil, mes?.sansDiplome]);
  useEffect(() => setMontrees(PAR_PAGE), [filtre, genre]);

  // Les offres classées d'après le profil : métier (du profil, sinon de la recherche), compétences, langues parlées.
  const ctx = useMemo(() => ({ metier: profil.carriere.metier || mes?.metier || "", competences: profil.carriere.competences, langues: s.reponses.langues }), [profil.carriere, mes?.metier, s.reponses.langues]);
  const classees = useMemo(() => {
    const liste = mes?.offres ?? [];
    return contexteUtile(ctx) ? rangerPourMoi(liste, ctx) : liste.map((offre) => ({ offre, classement: { score: 0, raisons: [] as string[] } }));
  }, [mes?.offres, ctx]);
  const compte = useMemo(
    () => ({
      "pour-vous": classees.filter((x) => x.classement.score >= SEUIL_POUR_VOUS).length,
      nouvelles: classees.filter((x) => x.offre.nouvelle).length,
      gardees: classees.filter((x) => x.offre.gardee).length,
    }),
    [classees],
  );
  const filtrees = classees.filter(({ offre, classement }) =>
    filtre === "pour-vous" ? classement.score >= SEUIL_POUR_VOUS : filtre === "nouvelles" ? offre.nouvelle : filtre === "gardees" ? offre.gardee : true,
  );

  const charger = useCallback(async () => {
    try {
      const m = await lireOffres(genre);
      setMes(m);
      setMetier((avant) => avant || (m.sansDiplome ? "" : m.metier));
      setEtat("");
    } catch {
      setEtat("erreur");
    }
  }, [genre]);

  useEffect(() => {
    if (apercu || !s.userId || !s.profilEnLigne) return;
    setEtat("en-cours");
    void charger();
    void etatNotifications().then(setNotifs).catch(() => undefined);
  }, [apercu, s.userId, s.profilEnLigne, charger]);

  const sansSource = mes ? !PAYS_AVEC_OFFRES.includes(mes.destination) : false;
  useEffect(() => {
    if (!mes || !sansSource) return;
    void lirePortails(mes.destination).then(setPortails).catch(() => undefined);
  }, [mes, sansSource]);

  const pays = trouverDestination(mes?.destination)?.nom ?? "votre pays d'arrivée";

  async function chercher(choix: { metier: string } | { sansDiplome: true }) {
    if (recherche) return;
    setErreur("");
    setInfo("");
    setRecherche(true);
    try {
      const r = await reglerRecherche(choix);
      setInfo(r.source ? (r.trouvees > 0 ? `${r.trouvees} offre${r.trouvees > 1 ? "s" : ""} trouvée${r.trouvees > 1 ? "s" : ""} à l'instant. La recherche continue toute seule, plusieurs fois par jour.` : "Recherche enregistrée. Aucune offre pour l'instant : nous cherchons plusieurs fois par jour et nous vous prévenons.") : "Recherche enregistrée.");
      await charger();
    } catch (e) {
      setErreur(message(e, "Pas de connexion. Vérifiez votre réseau puis réessayez."));
    } finally {
      setRecherche(false);
    }
  }

  async function surOffre(o: Offre, geste: "garder" | "ecarter" | "postule") {
    if (action) return;
    setAction(o.id);
    setErreur("");
    try {
      if (geste === "garder") await marquerOffre(o.id, o.gardee ? null : "gardee");
      if (geste === "ecarter") await marquerOffre(o.id, "ecartee");
      if (geste === "postule") {
        await creerCandidature({ offreId: o.id, titre: o.titre, employeur: o.employeur, lieu: o.lieu, url: o.url, statut: "envoyee", envoyeeLe: aujourdhuiIso(new Date()) });
        await marquerOffre(o.id, "gardee");
      }
      await charger();
    } catch (e) {
      setErreur(message(e, "L'action n'a pas pu être enregistrée. Réessayez."));
    } finally {
      setAction("");
    }
  }

  async function basculerNotifications() {
    setErreur("");
    try {
      if (notifs === "actives") {
        await couperNotifications();
        setNotifs("inactives");
        return;
      }
      const nouvel = await activerNotifications();
      setNotifs(nouvel);
      if (nouvel === "actives") {
        if (s.userId && mes && !mes.alertes) await reglerAlertes(s.userId, true, mes.parEmail);
        await essayerNotification().catch(() => 0);
        setInfo("Notifications activées sur ce téléphone : un message d'essai vient de partir.");
      }
    } catch (e) {
      setErreur(message(e, "Les notifications n'ont pas pu être activées."));
    }
  }

  async function basculerEmail() {
    if (!s.userId || !mes) return;
    try {
      await reglerAlertes(s.userId, true, !mes.parEmail);
      await charger();
    } catch (e) {
      setErreur(message(e, "Le réglage n'a pas pu être enregistré."));
    }
  }

  if (etat === "en-cours" && !mes) return <div className="h-40 animate-pulse rounded-carte bg-line" aria-busy />;
  if (etat === "erreur" && !mes) return <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">Pas de connexion pour l&apos;instant. Réessayez dans un moment.</p>;
  if (mes && !mes.profil)
    return (
      <Carte className="flex flex-col gap-3">
        <p className="text-petit text-ink-muted">Répondez d&apos;abord au questionnaire de départ : les offres dépendent de votre pays d&apos;arrivée et de votre domaine.</p>
        <Link href="/projet" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
          Répondre au questionnaire
        </Link>
      </Carte>
    );
  if (!mes) return null;

  const cachees = Math.max(0, mes.total - mes.offres.length);

  return (
    <div className="flex flex-col gap-4">
      {genre === "emploi" ? (
        <Carte className="flex flex-col gap-3">
          <TitreCarte>Ma recherche</TitreCarte>
          {sansSource ? (
            <>
              <p className="text-petit text-ink-muted">
                Nous n&apos;avons pas encore de source d&apos;offres vérifiée pour {pays}. En attendant, cherchez directement sur ces portails officiels :
              </p>
              <ul className="flex flex-col gap-2">
                {portails.map((p) => (
                  <li key={p.url}>
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2 rounded-champ border border-line bg-white p-3 text-petit hover:border-green-600">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{p.nom}</span>
                        {p.note ? <span className="block text-ink-muted">{p.note}</span> : null}
                      </span>
                      <ArrowUpRight aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (metier.trim().length >= 3) void chercher({ metier: metier.trim() });
                }}
              >
                <label className="min-w-0 flex-1">
                  <span className="mb-1 block text-petit font-medium text-ink">Quel métier cherchez-vous ?</span>
                  <input
                    value={metier}
                    onChange={(e) => setMetier(e.target.value)}
                    maxLength={40}
                    placeholder="Par exemple : électricien, aide-soignante, cuisinier"
                    className="h-12 w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink outline-none focus:border-green-600"
                  />
                </label>
                <button type="submit" aria-label="Chercher" disabled={recherche || metier.trim().length < 3} className="bouton-vert flex h-12 w-12 shrink-0 items-center justify-center rounded-champ disabled:opacity-45">
                  <Search aria-hidden size={20} />
                </button>
              </form>
              <button
                type="button"
                disabled={recherche}
                onClick={() => void chercher({ sansDiplome: true })}
                className={cx("min-h-[48px] rounded-champ border px-3 text-left text-petit font-medium transition", mes.sansDiplome ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted hover:border-green-600 hover:text-ink")}
              >
                Je cherche un emploi qui ne demande pas de diplôme
              </button>
              {metierProfil && metierProfil.length >= 3 && !mes.sansDiplome && metierProfil.toLowerCase() !== mes.metier.toLowerCase() ? (
                <button
                  type="button"
                  disabled={recherche}
                  onClick={() => {
                    setMetier(metierProfil);
                    void chercher({ metier: metierProfil });
                  }}
                  className="touche inline-flex min-h-[48px] items-center gap-2 rounded-champ border border-green-600 bg-green-100 px-3 text-left text-petit font-semibold text-ink"
                >
                  <Sparkles aria-hidden size={16} className="shrink-0 text-green-700" /> Chercher les offres de mon métier : {metierProfil}
                </button>
              ) : null}
              {recherche ? <p className="text-petit text-ink-muted">Nous traduisons votre métier et nous interrogeons les sources d&apos;offres.</p> : null}
              {mes.motsCles.length ? (
                <p className="text-mention text-ink-muted">
                  Mots cherchés dans les annonces {trouverDestination(mes.destination) ? `(${pays})` : ""} : <span className="text-ink">{mes.motsCles.join(", ")}</span>
                </p>
              ) : (
                <p className="text-mention text-ink-muted">Sans métier précis, nous montrons les offres de votre domaine{mes.domaine ? ` (${mes.domaine})` : ""}.</p>
              )}
            </>
          )}
        </Carte>
      ) : (
        <Carte className="flex flex-col gap-2">
          <TitreCarte>Se former sur place</TitreCarte>
          <p className="text-petit text-ink-muted">
            Une formation en alternance vous apprend un métier dans une entreprise, avec un contrat. C&apos;est une porte d&apos;entrée quand il vous manque le diplôme demandé. Ces offres viennent de l&apos;agence fédérale pour l&apos;emploi ; les
            conditions de visa sont à vérifier avec le conseiller et sur les sources officielles.
          </p>
          <Link href="/conseiller" className="inline-flex min-h-[48px] items-center gap-1 text-petit font-medium text-green-700 underline">
            Poser la question au conseiller
          </Link>
        </Carte>
      )}

      {genre === "emploi" && !sansSource ? (
        <Carte className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">{notifs === "actives" ? <Bell aria-hidden size={18} /> : <BellOff aria-hidden size={18} />}</span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[16px] text-ink">Être prévenu des nouvelles offres</h2>
              <p className="text-petit text-ink-muted">
                {notifs === "actives"
                  ? "Ce téléphone vous prévient dès qu'une nouvelle offre correspond à votre recherche, une fois par jour au plus."
                  : notifs === "a-installer"
                    ? "Sur iPhone, ajoutez d'abord Smart TRAVEL à l'écran d'accueil (bouton Partager, puis « Sur l'écran d'accueil »), ouvrez-la depuis l'icône, puis revenez ici."
                    : notifs === "refusees"
                      ? "Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur, ou recevez les offres par e-mail."
                      : notifs === "indisponible"
                        ? "Ce navigateur ne sait pas afficher de notifications. Recevez les offres par e-mail."
                        : "Recevez une notification sur ce téléphone dès qu'une nouvelle offre correspond à votre recherche."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {notifs === "inactives" || notifs === "actives" ? (
              <Bouton variante={notifs === "actives" ? "secondaire" : "principal"} onClick={() => void basculerNotifications()}>
                {notifs === "actives" ? "Couper sur ce téléphone" : "Activer sur ce téléphone"}
              </Bouton>
            ) : null}
            <Bouton variante="secondaire" onClick={() => void basculerEmail()} aria-pressed={mes.parEmail}>
              {mes.parEmail ? <Check aria-hidden size={18} /> : null} {mes.parEmail ? "E-mail activé" : "Recevoir aussi par e-mail"}
            </Bouton>
          </div>
        </Carte>
      ) : null}

      {info ? <p className="rounded-champ border border-green-600 bg-green-100 p-3 text-petit text-ink">{info}</p> : null}
      {erreur ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
          {erreur}
        </p>
      ) : null}

      {!sansSource || genre === "formation" ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[16px] text-ink">
              {mes.total > 0 ? `${mes.total} ${genre === "formation" ? "formation" : "offre"}${mes.total > 1 ? "s" : ""} pour vous` : genre === "formation" ? "Aucune formation trouvée pour l'instant" : "Aucune offre pour l'instant"}
            </h2>
          </div>
          {mes.total === 0 ? (
            <p className="text-petit text-ink-muted">
              {genre === "formation"
                ? "Les formations en alternance sont cherchées avec les mots de votre recherche d'emploi. Indiquez un métier dans l'onglet Offres."
                : "Indiquez un métier ci-dessus, ou essayez un mot plus simple. La recherche tourne plusieurs fois par jour : les nouvelles offres arrivent ici."}
            </p>
          ) : null}
          {mes.total > 0 && classees.length > 3 ? (
            <div role="group" aria-label="Filtrer les offres" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
              {(
                [
                  ["toutes", contexteUtile(ctx) ? "Pour vous d'abord" : "Toutes", classees.length],
                  ...(contexteUtile(ctx) ? ([["pour-vous", "Pour vous", compte["pour-vous"]]] as const) : []),
                  ["nouvelles", "Nouvelles", compte.nouvelles],
                  ["gardees", "Gardées", compte.gardees],
                ] as [Filtre, string, number][]
              ).map(([cle, nom, n]) => (
                <button
                  key={cle}
                  type="button"
                  aria-pressed={filtre === cle}
                  onClick={() => setFiltre(cle)}
                  className={cx("touche inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full border px-4 text-petit font-semibold", filtre === cle ? "border-green-600 bg-green-100 text-ink" : "border-line bg-white text-ink-muted")}
                >
                  {filtre === cle ? <Check aria-hidden size={16} /> : null} {nom} <span className="font-normal opacity-75">{n}</span>
                </button>
              ))}
            </div>
          ) : null}
          {filtrees.length === 0 && classees.length > 0 ? (
            <div className="rounded-champ border border-line p-4 text-petit text-ink-muted">
              {filtre === "pour-vous" ? (
                <>
                  Aucune offre ne ressemble encore à votre profil.{" "}
                  <Link href="/profil#modifier-profil" className="font-semibold text-green-700 underline">
                    Ajoutez vos compétences
                  </Link>{" "}
                  ou regardez toutes les offres.
                </>
              ) : filtre === "gardees" ? (
                "Touchez le marque-page d'une offre pour la garder ici."
              ) : (
                "Pas de nouvelle offre depuis votre dernière visite. Les recherches tournent plusieurs fois par jour."
              )}
            </div>
          ) : null}
          <ul className="liste-legere flex flex-col gap-3">
            {filtrees.slice(0, montrees).map(({ offre: o, classement }) => (
              <li key={o.id} className="carte flex flex-col gap-2 rounded-carte p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {classement.score >= SEUIL_POUR_VOUS ? <Badge ton="vert">Pour vous</Badge> : null}
                  {o.nouvelle ? <Badge ton="vert">Nouvelle</Badge> : null}
                  {o.visa ? <Badge ton="jaune">Recrute aussi à l&apos;étranger</Badge> : null}
                  {o.candidature ? <Badge ton="vert">Candidature notée</Badge> : null}
                </div>
                <h3 className="text-[16px] font-semibold leading-snug text-ink">{o.titre}</h3>
                <p className="text-petit text-ink-muted">{[o.employeur, o.lieu].filter(Boolean).join(" · ") || "Employeur non précisé dans l'annonce"}</p>
                {o.resume ? <p className="line-clamp-3 text-petit text-ink-muted">{o.resume}</p> : null}
                {classement.raisons.length ? (
                  <p className="flex items-start gap-1.5 text-mention text-green-700">
                    <Sparkles aria-hidden size={14} className="mt-px shrink-0" /> Correspond à {classement.raisons.join(", ")}
                  </p>
                ) : null}
                <p className="text-mention text-ink-muted">
                  {SOURCES[o.source] ?? "Source publique"}
                  {o.publieeLe ? ` · publiée le ${dateCourte(o.publieeLe)}` : ""}
                  {LANGUES_ANNONCE[o.langue] ? ` · annonce ${LANGUES_ANNONCE[o.langue]}` : ""}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <a href={o.url} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[48px] items-center gap-1 rounded-champ px-4 text-petit font-semibold">
                    Voir l&apos;annonce <ArrowUpRight aria-hidden size={16} />
                  </a>
                  {!o.candidature ? (
                    <button type="button" disabled={action === o.id} onClick={() => void surOffre(o, "postule")} className="inline-flex min-h-[48px] items-center gap-1 rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600">
                      <Check aria-hidden size={16} /> J&apos;ai postulé
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={action === o.id}
                    aria-pressed={o.gardee}
                    aria-label={o.gardee ? "Ne plus garder cette offre" : "Garder cette offre"}
                    onClick={() => void surOffre(o, "garder")}
                    className={cx("flex h-12 w-12 items-center justify-center rounded-champ border", o.gardee ? "border-green-600 bg-green-100 text-green-700" : "border-line bg-white text-ink-muted hover:border-green-600")}
                  >
                    {o.gardee ? <BookmarkCheck aria-hidden size={18} /> : <Bookmark aria-hidden size={18} />}
                  </button>
                  <button type="button" disabled={action === o.id} aria-label="Écarter cette offre" onClick={() => void surOffre(o, "ecarter")} className="flex h-12 w-12 items-center justify-center rounded-champ border border-line bg-white text-ink-muted hover:border-danger hover:text-danger">
                    <X aria-hidden size={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {filtrees.length > montrees ? (
            <button type="button" onClick={() => setMontrees((n) => n + PAR_PAGE)} className="touche inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
              <ChevronDown aria-hidden size={18} /> Voir {Math.min(PAR_PAGE, filtrees.length - montrees)} offre{Math.min(PAR_PAGE, filtrees.length - montrees) > 1 ? "s" : ""} de plus
              <span className="font-normal text-ink-muted">({filtrees.length - montrees} restantes)</span>
            </button>
          ) : null}
          {cachees > 0 ? (
            <Carte className="flex flex-col gap-2">
              <p className="text-petit text-ink-muted">
                {cachees} autre{cachees > 1 ? "s" : ""} {genre === "formation" ? "formation" : "offre"}
                {cachees > 1 ? "s" : ""} correspond{cachees > 1 ? "ent" : ""} à votre recherche. Elles s&apos;ouvrent avec la formule Complet.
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
          <span className="font-semibold text-ink">Ne payez jamais pour être embauché.</span> Ces annonces viennent de sources publiques et nous ne connaissons pas les employeurs : vérifiez que l&apos;entreprise existe avant d&apos;envoyer vos papiers. Une offre
          d&apos;emploi ne donne pas un visa : la décision appartient au consulat.
        </p>
      </div>
    </div>
  );
}

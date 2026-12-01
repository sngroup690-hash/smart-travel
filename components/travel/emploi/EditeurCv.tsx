"use client";

// Le CV construit pas à pas avec la personne : sept rubriques, une relecture automatique, l'aide de l'IA pour mieux dire
// (jamais pour inventer), la traduction dans la langue du pays, et les règles du pays visé à côté.
// Tout est enregistré tout seul dans son espace (table tv_cv).

import { useEffect, useMemo, useRef, useState } from "react";
import { emailAffiche } from "@/lib/travel/entree";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowUpRight, Check, ChevronDown, FileDown, Info, Languages, Plus, Sparkles, Trash2 } from "lucide-react";
import { Bouton, Carte, Progression, cx } from "@/components/ui/base";
import { avancementCv, avecTextes, cvDeDepart, LANGUES_DU_CV, NIVEAUX, normeDe, relireCv, rubriques, textesDuCv, type Cv, type Experience, type Formation, type LangueDuCv, type NiveauLangue } from "@/lib/travel/cv";
import { ChoixDesign } from "./DesignCv";
import { ameliorer, enregistrerCv, lireCv, lireReglesCv, traduire } from "@/lib/travel/emploi";
import { destination as trouverDestination, paysDepart } from "@/lib/travel/pays";
import { useSession } from "../Session";

const CHAMP = "h-12 w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink outline-none focus:border-green-600";
const ZONE = "w-full resize-y rounded-champ border border-line bg-white px-3 py-2 text-[16px] leading-relaxed text-ink outline-none focus:border-green-600";
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function Champ({ nom, children, aide }: { nom: string; children: React.ReactNode; aide?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-petit font-medium text-ink">{nom}</span>
      {children}
      {aide ? <span className="mt-1 block text-mention text-ink-muted">{aide}</span> : null}
    </label>
  );
}

/** Mois et année, avec deux listes : marche sur tous les téléphones. */
function ChoixMois({ nom, valeur, surChange, inactif }: { nom: string; valeur: string; surChange: (v: string) => void; inactif?: boolean }) {
  const annee = valeur.slice(0, 4);
  const mois = valeur.slice(5, 7);
  const cetteAnnee = new Date().getFullYear();
  const regler = (a: string, m: string) => surChange(a && m ? `${a}-${m}` : a ? `${a}-01` : "");
  return (
    <fieldset className="min-w-0" disabled={inactif}>
      <legend className="mb-1 text-petit font-medium text-ink">{nom}</legend>
      <div className="flex gap-2">
        <select aria-label={`${nom} : mois`} value={mois} onChange={(e) => regler(annee || String(cetteAnnee), e.target.value)} className={cx(CHAMP, "px-2", inactif && "opacity-45")}>
          <option value="">Mois</option>
          {MOIS.map((m, i) => (
            <option key={m} value={String(i + 1).padStart(2, "0")}>
              {m}
            </option>
          ))}
        </select>
        <select aria-label={`${nom} : année`} value={annee} onChange={(e) => regler(e.target.value, mois)} className={cx(CHAMP, "px-2", inactif && "opacity-45")}>
          <option value="">Année</option>
          {Array.from({ length: 56 }, (_, i) => String(cetteAnnee + 1 - i)).map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

/** Réduit une photo dans le téléphone (300 × 375, cadrée au centre) : c'est cette petite image qui est gardée. */
async function reduirePhoto(fichier: File): Promise<string> {
  const image = await createImageBitmap(fichier);
  const toile = document.createElement("canvas");
  toile.width = 300;
  toile.height = 375;
  const ctx = toile.getContext("2d");
  if (!ctx) throw new Error("photo");
  const echelle = Math.max(300 / image.width, 375 / image.height);
  const l = image.width * echelle;
  const h = image.height * echelle;
  ctx.drawImage(image, (300 - l) / 2, (375 - h) / 2, l, h);
  for (const qualite of [0.85, 0.75, 0.62, 0.5, 0.4]) {
    const donnees = toile.toDataURL("image/jpeg", qualite);
    if (donnees.length < 38_000) return donnees;
  }
  throw new Error("photo");
}

const lignes = (t: string, max: number, longueur: number): string[] =>
  t
    .split(/\n+/)
    .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim().slice(0, longueur))
    .filter(Boolean)
    .slice(0, max);

/** `apercu` : CV et pays fournis d'avance (contrôle de l'écran sans compte) ; rien n'est alors lu ni enregistré en base. */
export function EditeurCv({ apercu }: { apercu?: { cv: Cv; destination: string } }) {
  const s = useSession();
  const destination = apercu?.destination ?? s.reponses.destination;
  const norme = normeDe(destination);
  const nomPays = trouverDestination(destination)?.nom ?? "votre pays d'arrivée";
  const [cv, setCv] = useState<Cv | null>(apercu?.cv ?? null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">(apercu ? "" : "en-cours");
  const [sauve, setSauve] = useState<"" | "en-cours" | "fait" | "erreur">("");
  const [ouverte, setOuverte] = useState("identite");
  const [regles, setRegles] = useState<{ format: string; regles: string[]; source: string } | null>(null);
  const [aide, setAide] = useState<{ cle: string; texte?: string; taches?: string[] } | null>(null);
  const [enAide, setEnAide] = useState("");
  const [message, setMessage] = useState("");
  const [abonnement, setAbonnement] = useState(false);
  const [avantTraduction, setAvantTraduction] = useState<Cv | null>(null);
  const [aujourdhui, setAujourdhui] = useState<Date | null>(null);
  // Change quand un texte est remplacé d'un coup (proposition de l'IA, traduction, ligne retirée) : les zones de texte se rechargent.
  const [version, setVersion] = useState(0);
  const modifie = useRef(false);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setAujourdhui(new Date()), []);

  useEffect(() => {
    if (apercu || !s.userId || !s.profilEnLigne) return;
    let vivant = true;
    lireCv()
      .then((lu) => {
        if (!vivant) return;
        setCv(lu ?? cvDeDepart(s.reponses, emailAffiche(s.email), paysDepart(s.reponses.paysDepart)?.nom ?? ""));
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.userId, s.profilEnLigne]);

  useEffect(() => {
    if (!destination) return;
    void lireReglesCv(destination).then(setRegles).catch(() => undefined);
  }, [destination]);

  // Enregistrement automatique, une seconde et demie après la dernière frappe.
  useEffect(() => {
    if (!cv || !s.userId || !modifie.current) return;
    if (minuterie.current) clearTimeout(minuterie.current);
    setSauve("en-cours");
    const userId = s.userId;
    minuterie.current = setTimeout(() => {
      enregistrerCv(userId, cv)
        .then(() => setSauve("fait"))
        .catch(() => setSauve("erreur"));
    }, 1500);
    return () => {
      if (minuterie.current) clearTimeout(minuterie.current);
    };
  }, [cv, s.userId]);

  const changer = (suite: (avant: Cv) => Cv) => {
    modifie.current = true;
    setCv((avant) => (avant ? suite(avant) : avant));
  };
  const identite = (cle: keyof Cv["identite"], valeur: string) => changer((c) => ({ ...c, identite: { ...c.identite, [cle]: valeur } }));
  const experience = (i: number, morceau: Partial<Experience>) => changer((c) => ({ ...c, experiences: c.experiences.map((e, n) => (n === i ? { ...e, ...morceau } : e)) }));
  const formation = (i: number, morceau: Partial<Formation>) => changer((c) => ({ ...c, formations: c.formations.map((f, n) => (n === i ? { ...f, ...morceau } : f)) }));

  const remarques = useMemo(() => (cv && aujourdhui ? relireCv(cv, destination, aujourdhui) : []), [cv, destination, aujourdhui]);
  const parties = useMemo(() => (cv ? rubriques(cv) : []), [cv]);

  async function demanderAide(cle: string, genre: "resume" | "taches", source: string, poste: string) {
    if (!cv || enAide) return;
    setMessage("");
    setAbonnement(false);
    setAide(null);
    setEnAide(cle);
    try {
      const r = await ameliorer(genre, source, poste, cv.langueCv);
      if (r.inchange) setMessage(r.message ?? "Votre texte est gardé tel quel.");
      else setAide({ cle, texte: r.texte, taches: r.taches?.length ? r.taches : undefined });
    } catch (e) {
      setMessage(e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : "Pas de connexion. Vérifiez votre réseau puis réessayez.");
      setAbonnement((e as { abonnement?: boolean }).abonnement === true);
    } finally {
      setEnAide("");
    }
  }

  async function traduireCv(langue: LangueDuCv) {
    if (!cv || enAide) return;
    setMessage("");
    setAbonnement(false);
    setEnAide("traduction");
    try {
      const tous = textesDuCv(cv);
      const pleins = tous.filter(Boolean);
      const traduits = pleins.length ? await traduire(pleins, langue) : [];
      let n = 0;
      const remis = tous.map((t) => (t ? traduits[n++] ?? t : ""));
      setAvantTraduction(cv);
      changer(() => avecTextes(cv, remis, langue));
      setVersion((v) => v + 1);
      setMessage("CV traduit. C'est une traduction automatique : faites-la relire par une personne qui parle bien la langue avant d'envoyer.");
    } catch (e) {
      setMessage(e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : "Pas de connexion. Vérifiez votre réseau puis réessayez.");
      setAbonnement((e as { abonnement?: boolean }).abonnement === true);
    } finally {
      setEnAide("");
    }
  }

  if (etat === "en-cours") return <div className="h-60 animate-pulse rounded-carte bg-line" aria-busy />;
  if (etat === "erreur" || !cv) return <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">Pas de connexion pour l&apos;instant. Réessayez dans un moment.</p>;

  const avancement = avancementCv(cv);
  const bloquants = remarques.filter((r) => r.niveau === "bloquant");
  const autresLangues = norme.langues.filter((l) => l !== cv.langueCv);

  const proposition = (cle: string, surGarder: (a: { texte?: string; taches?: string[] }) => void) =>
    aide?.cle === cle ? (
      <div className="flex flex-col gap-2 rounded-champ border border-green-600 bg-green-100 p-3">
        <p className="text-mention font-semibold text-ink">Proposition (rien n&apos;a été ajouté à vos faits)</p>
        <p className="whitespace-pre-wrap text-petit text-ink">{aide.taches ? aide.taches.join("\n") : aide.texte}</p>
        <div className="flex flex-wrap gap-2">
          <Bouton
            className="min-h-[44px]"
            onClick={() => {
              surGarder(aide);
              setAide(null);
              setVersion((v) => v + 1);
            }}
          >
            <Check aria-hidden size={18} /> Utiliser ce texte
          </Bouton>
          <Bouton variante="secondaire" className="min-h-[44px]" onClick={() => setAide(null)}>
            Garder le mien
          </Bouton>
        </div>
      </div>
    ) : null;

  const boutonAide = (cle: string, inactif: boolean, surClic: () => void) => (
    <button type="button" disabled={inactif || enAide !== ""} onClick={surClic} className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600 disabled:opacity-45">
      <Sparkles aria-hidden size={16} className="text-green-700" /> {enAide === cle ? "L'IA réécrit votre texte" : "Mieux le dire avec l'IA"}
    </button>
  );

  const rubrique = (cle: string, children: React.ReactNode) => {
    const partie = parties.find((p) => p.cle === cle);
    const active = ouverte === cle;
    const aCorriger = remarques.filter((r) => r.rubrique === cle);
    return (
      <section key={cle} className="carte rounded-carte">
        <button type="button" aria-expanded={active} onClick={() => setOuverte(active ? "" : cle)} className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left">
          <span className={cx("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-mention font-bold", partie?.faite ? "bg-green-100 text-green-700" : "bg-line text-ink-muted")}>
            {partie?.faite ? <Check aria-hidden size={16} /> : parties.findIndex((p) => p.cle === cle) + 1}
          </span>
          <span className="min-w-0 flex-1 font-semibold text-ink">{partie?.nom}</span>
          {aCorriger.some((r) => r.niveau === "bloquant") ? <AlertTriangle aria-label="À compléter" size={16} className="shrink-0 text-yellow-500" /> : null}
          <ChevronDown aria-hidden size={18} className={cx("shrink-0 text-ink-muted transition-transform", active && "rotate-180")} />
        </button>
        {active ? (
          <div className="flex flex-col gap-3 border-t border-line p-4">
            {children}
            {aCorriger.length ? (
              <ul className="flex flex-col gap-1">
                {aCorriger.map((r) => (
                  <li key={r.texte} className="flex items-start gap-2 text-petit text-ink-muted">
                    {r.niveau === "bloquant" ? <AlertTriangle aria-hidden size={16} className="mt-0.5 shrink-0 text-yellow-500" /> : <Info aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />}
                    {r.texte}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/emploi?onglet=cv" className="inline-flex min-h-[44px] items-center gap-1 text-petit font-medium text-green-700">
          <ArrowLeft aria-hidden size={16} /> Emploi
        </Link>
        <h1 className="titre-lueur text-[26px]">Mon CV</h1>
        <p className="mt-1 text-petit text-ink-muted">Remplissez une rubrique après l&apos;autre. Tout s&apos;enregistre tout seul, et le CV prend la forme attendue dans votre pays d&apos;arrivée ({nomPays}).</p>
      </div>

      <Carte phare className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[16px] text-ink">Avancement</h2>
          <span className="text-mention text-ink-muted" aria-live="polite">
            {sauve === "en-cours" ? "Enregistrement" : sauve === "fait" ? "Enregistré" : sauve === "erreur" ? "Non enregistré : vérifiez votre réseau" : ""}
          </span>
        </div>
        <Progression valeur={avancement} couleur={avancement >= 1 ? "vert" : "jaune"} libelle="Avancement du CV" />
        <p className="text-petit text-ink-muted">
          {bloquants.length ? `${bloquants.length} point${bloquants.length > 1 ? "s" : ""} à compléter avant d'envoyer ce CV.` : avancement >= 1 ? "Votre CV est complet. Relisez-le une dernière fois, puis téléchargez-le." : "Continuez : chaque rubrique remplie rend votre CV plus solide."}
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-0">
            <span className="mb-1 block text-mention font-medium text-ink-muted">Langue du CV</span>
            <select value={cv.langueCv} onChange={(e) => changer((c) => ({ ...c, langueCv: e.target.value as LangueDuCv }))} className="h-11 rounded-champ border border-line bg-white px-2 text-petit text-ink outline-none focus:border-green-600">
              {LANGUES_DU_CV.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nom}
                </option>
              ))}
            </select>
          </label>
          {autresLangues.map((l) => (
            <button key={l} type="button" disabled={enAide !== ""} onClick={() => void traduireCv(l)} className="inline-flex min-h-[44px] items-center gap-2 rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600 disabled:opacity-45">
              <Languages aria-hidden size={16} className="text-green-700" /> {enAide === "traduction" ? "Traduction en cours" : `Traduire en ${LANGUES_DU_CV.find((x) => x.code === l)?.nom.toLowerCase()}`}
            </button>
          ))}
          {avantTraduction ? (
            <button
              type="button"
              onClick={() => {
                changer(() => avantTraduction);
                setAvantTraduction(null);
                setVersion((v) => v + 1);
                setMessage("Traduction annulée : votre texte d'origine est revenu.");
              }}
              className="inline-flex min-h-[44px] items-center px-2 text-petit font-medium text-ink-muted underline"
            >
              Annuler la traduction
            </button>
          ) : null}
        </div>
        <Link href="/cv" className="bouton-vert inline-flex min-h-[46px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
          <FileDown aria-hidden size={18} /> Voir et télécharger en PDF
        </Link>
      </Carte>

      <ChoixDesign
        cv={cv}
        destination={destination}
        domaine={s.reponses.domaine || null}
        nomPays={nomPays}
        choisir={(modele) => changer((c) => ({ ...c, modele }))}
        ajouterPhoto={(fichier) =>
          void reduirePhoto(fichier)
            .then((photo) => changer((c) => ({ ...c, photo })))
            .catch(() => setMessage("Cette photo n'a pas pu être lue. Essayez-en une autre."))
        }
      />

      {message ? (
        <div className="flex flex-col gap-2 rounded-champ border border-line bg-white p-3">
          <p className="text-petit text-ink">{message}</p>
          {abonnement ? (
            <Link href="/abonnement" className="bouton-or inline-flex min-h-[44px] items-center justify-center rounded-champ px-4 text-petit font-semibold">
              Voir les formules
            </Link>
          ) : null}
        </div>
      ) : null}

      {rubrique("identite", <>
        <div className="grid gap-3 sm:grid-cols-2">
          <Champ nom="Prénom">
            <input value={cv.identite.prenom} onChange={(e) => identite("prenom", e.target.value)} maxLength={50} autoComplete="given-name" className={CHAMP} />
          </Champ>
          <Champ nom="Nom">
            <input value={cv.identite.nom} onChange={(e) => identite("nom", e.target.value)} maxLength={50} autoComplete="family-name" className={CHAMP} />
          </Champ>
          <Champ nom="E-mail">
            <input value={cv.identite.email} onChange={(e) => identite("email", e.target.value)} maxLength={120} inputMode="email" autoComplete="email" className={CHAMP} />
          </Champ>
          <Champ nom="Téléphone" aide="Avec l'indicatif du pays : +237…">
            <input value={cv.identite.telephone} onChange={(e) => identite("telephone", e.target.value)} maxLength={30} inputMode="tel" autoComplete="tel" className={CHAMP} />
          </Champ>
          <Champ nom="Ville">
            <input value={cv.identite.ville} onChange={(e) => identite("ville", e.target.value)} maxLength={60} className={CHAMP} />
          </Champ>
          <Champ nom="Pays">
            <input value={cv.identite.pays} onChange={(e) => identite("pays", e.target.value)} maxLength={60} className={CHAMP} />
          </Champ>
          <Champ nom="Profil LinkedIn ou site (facultatif)">
            <input value={cv.identite.lien} onChange={(e) => identite("lien", e.target.value)} maxLength={200} inputMode="url" placeholder="https://" className={CHAMP} />
          </Champ>
          {norme.naissance || cv.identite.naissance ? (
            <Champ nom="Date de naissance" aide={norme.naissance ? "D'usage dans ce pays." : "Ne sera pas imprimée : ce n'est pas l'usage dans ce pays."}>
              <input type="date" value={cv.identite.naissance} onChange={(e) => identite("naissance", e.target.value)} className={CHAMP} />
            </Champ>
          ) : null}
          {norme.naissance ? (
            <Champ nom="Nationalité">
              <input value={cv.identite.nationalite} onChange={(e) => identite("nationalite", e.target.value)} maxLength={40} className={CHAMP} />
            </Champ>
          ) : null}
        </div>
        {(
          <div className="flex items-center gap-3">
            {cv.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cv.photo} alt="Votre photo" width={60} height={75} className="h-[75px] w-[60px] rounded-champ border border-line object-cover" />
            ) : null}
            <div className="flex min-w-0 flex-col gap-1">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center self-start rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600">
                {cv.photo ? "Changer la photo" : "Ajouter une photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const fichier = e.target.files?.[0];
                    e.target.value = "";
                    if (!fichier) return;
                    reduirePhoto(fichier)
                      .then((photo) => changer((c) => ({ ...c, photo })))
                      .catch(() => setMessage("Cette photo n'a pas pu être lue. Essayez-en une autre."));
                  }}
                />
              </label>
              {cv.photo ? (
                <button type="button" onClick={() => changer((c) => ({ ...c, photo: "" }))} className="self-start text-mention font-medium text-ink-muted underline">
                  Retirer la photo
                </button>
              ) : null}
              <span className="text-mention text-ink-muted">{norme.photo ? "Photo professionnelle, de face, sur fond neutre." : "Pas l'usage dans ce pays : la version sans photo est conseillée pour l'envoyer."}</span>
            </div>
          </div>
        )}
      </>)}

      {rubrique("titre", <>
        <Champ nom="Poste visé" aide="Écrivez-le avec les mots de l'annonce.">
          <input value={cv.identite.titre} onChange={(e) => identite("titre", e.target.value)} maxLength={90} className={CHAMP} />
        </Champ>
        <Champ nom="Présentation" aide="Deux à quatre phrases : votre métier, votre expérience, ce que vous apportez.">
          <textarea rows={4} value={cv.resume} onChange={(e) => changer((c) => ({ ...c, resume: e.target.value.slice(0, 700) }))} className={ZONE} />
        </Champ>
        {boutonAide("resume", cv.resume.trim().length < 15, () => void demanderAide("resume", "resume", cv.resume, cv.identite.titre))}
        {proposition("resume", (a) => a.texte && changer((c) => ({ ...c, resume: a.texte ?? c.resume })))}
      </>)}

      {rubrique("experiences", <>
        {cv.experiences.map((e, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-champ border border-line p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ nom="Poste">
                <input value={e.poste} onChange={(ev) => experience(i, { poste: ev.target.value })} maxLength={90} className={CHAMP} />
              </Champ>
              <Champ nom="Employeur">
                <input value={e.employeur} onChange={(ev) => experience(i, { employeur: ev.target.value })} maxLength={90} className={CHAMP} />
              </Champ>
              <Champ nom="Ville, pays">
                <input value={e.lieu} onChange={(ev) => experience(i, { lieu: ev.target.value })} maxLength={60} className={CHAMP} />
              </Champ>
              <label className="flex min-h-[48px] items-center gap-2 self-end text-petit text-ink">
                <input type="checkbox" checked={e.enCours} onChange={(ev) => experience(i, { enCours: ev.target.checked, fin: ev.target.checked ? "" : e.fin })} className="h-5 w-5 accent-[var(--green-600)]" /> J&apos;y travaille encore
              </label>
              <ChoixMois nom="Début" valeur={e.debut} surChange={(v) => experience(i, { debut: v })} />
              <ChoixMois nom="Fin" valeur={e.fin} surChange={(v) => experience(i, { fin: v })} inactif={e.enCours} />
            </div>
            <Champ nom="Ce que vous avez fait" aide="Une ligne par tâche ou par résultat. Écrivez vos vrais chiffres quand vous en avez.">
              <textarea rows={4} defaultValue={e.taches.join("\n")} key={`t-${version}-${i}`} onChange={(ev) => experience(i, { taches: lignes(ev.target.value, 8, 220) })} className={ZONE} />
            </Champ>
            {boutonAide(`taches-${i}`, e.taches.join(" ").length < 15, () => void demanderAide(`taches-${i}`, "taches", e.taches.join("\n"), e.poste || cv.identite.titre))}
            {proposition(`taches-${i}`, (a) => a.taches && experience(i, { taches: a.taches.slice(0, 8) }))}
            <button type="button" onClick={() => {
                changer((c) => ({ ...c, experiences: c.experiences.filter((_, n) => n !== i) }));
                setVersion((v) => v + 1);
              }} className="inline-flex min-h-[40px] items-center gap-1 self-start text-mention font-medium text-ink-muted hover:text-danger">
              <Trash2 aria-hidden size={14} /> Retirer cette expérience
            </button>
          </div>
        ))}
        {cv.experiences.length < 12 ? (
          <Bouton variante="secondaire" onClick={() => changer((c) => ({ ...c, experiences: [...c.experiences, { poste: "", employeur: "", lieu: "", debut: "", fin: "", enCours: false, taches: [] }] }))}>
            <Plus aria-hidden size={18} /> Ajouter une expérience
          </Bouton>
        ) : null}
        <p className="text-mention text-ink-muted">Du plus récent au plus ancien. Un stage, un projet ou un travail dans un cadre informel comptent aussi.</p>
      </>)}

      {rubrique("formations", <>
        {cv.formations.map((f, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-champ border border-line p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ nom="Diplôme ou formation">
                <input value={f.diplome} onChange={(ev) => formation(i, { diplome: ev.target.value })} maxLength={120} className={CHAMP} />
              </Champ>
              <Champ nom="Établissement">
                <input value={f.etablissement} onChange={(ev) => formation(i, { etablissement: ev.target.value })} maxLength={120} className={CHAMP} />
              </Champ>
              <Champ nom="Ville, pays">
                <input value={f.lieu} onChange={(ev) => formation(i, { lieu: ev.target.value })} maxLength={60} className={CHAMP} />
              </Champ>
              <Champ nom="Précision (facultatif)" aide="Spécialité, mention, sujet du mémoire.">
                <input value={f.detail} onChange={(ev) => formation(i, { detail: ev.target.value })} maxLength={200} className={CHAMP} />
              </Champ>
              <ChoixMois nom="Début" valeur={f.debut} surChange={(v) => formation(i, { debut: v })} />
              <ChoixMois nom="Fin ou obtention" valeur={f.fin} surChange={(v) => formation(i, { fin: v })} />
            </div>
            <button type="button" onClick={() => changer((c) => ({ ...c, formations: c.formations.filter((_, n) => n !== i) }))} className="inline-flex min-h-[40px] items-center gap-1 self-start text-mention font-medium text-ink-muted hover:text-danger">
              <Trash2 aria-hidden size={14} /> Retirer cette formation
            </button>
          </div>
        ))}
        {cv.formations.length < 8 ? (
          <Bouton variante="secondaire" onClick={() => changer((c) => ({ ...c, formations: [...c.formations, { diplome: "", etablissement: "", lieu: "", debut: "", fin: "", detail: "" }] }))}>
            <Plus aria-hidden size={18} /> Ajouter un diplôme ou une formation
          </Bouton>
        ) : null}
      </>)}

      {rubrique("competences", <>
        <Champ nom="Compétences" aide="Une par ligne, avec les mots exacts des annonces de votre métier (outils, techniques, logiciels).">
          <textarea rows={6} defaultValue={cv.competences.join("\n")} key={`c-${version}`} onChange={(e) => changer((c) => ({ ...c, competences: [...new Set(lignes(e.target.value, 24, 60))] }))} className={ZONE} />
        </Champ>
      </>)}

      {rubrique("langues", <>
        {cv.langues.map((l, i) => (
          <div key={i} className="flex items-end gap-2">
            <Champ nom="Langue">
              <input value={l.langue} onChange={(e) => changer((c) => ({ ...c, langues: c.langues.map((x, n) => (n === i ? { ...x, langue: e.target.value } : x)) }))} maxLength={30} className={CHAMP} />
            </Champ>
            <label className="shrink-0">
              <span className="mb-1 block text-petit font-medium text-ink">Niveau</span>
              <select value={l.niveau} onChange={(e) => changer((c) => ({ ...c, langues: c.langues.map((x, n) => (n === i ? { ...x, niveau: e.target.value as NiveauLangue } : x)) }))} className={cx(CHAMP, "w-auto px-2")}>
                {NIVEAUX.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" aria-label="Retirer cette langue" onClick={() => changer((c) => ({ ...c, langues: c.langues.filter((_, n) => n !== i) }))} className="flex h-12 w-11 shrink-0 items-center justify-center rounded-champ border border-line bg-white text-ink-muted hover:border-danger hover:text-danger">
              <Trash2 aria-hidden size={16} />
            </button>
          </div>
        ))}
        {cv.langues.length < 8 ? (
          <Bouton variante="secondaire" onClick={() => changer((c) => ({ ...c, langues: [...c.langues, { langue: "", niveau: "B1" }] }))}>
            <Plus aria-hidden size={18} /> Ajouter une langue
          </Bouton>
        ) : null}
        <p className="text-mention text-ink-muted">A1 et A2 : débutant. B1 et B2 : vous vous débrouillez au travail. C1 et C2 : vous parlez couramment.</p>
      </>)}

      {rubrique("plus", <>
        <Champ nom="Certifications et attestations (facultatif)" aide="Une par ligne : nom, organisme, année.">
          <textarea rows={3} defaultValue={cv.certifications.join("\n")} key={`ce-${version}`} onChange={(e) => changer((c) => ({ ...c, certifications: lignes(e.target.value, 10, 140) }))} className={ZONE} />
        </Champ>
        <Champ nom="Centres d'intérêt (facultatif)" aide="Une ligne chacun. Gardez ceux qui disent quelque chose de vous : sport d'équipe, bénévolat, association.">
          <textarea rows={3} defaultValue={cv.centres.join("\n")} key={`ci-${version}`} onChange={(e) => changer((c) => ({ ...c, centres: lignes(e.target.value, 8, 60) }))} className={ZONE} />
        </Champ>
      </>)}

      {regles ? (
        <Carte className="flex flex-col gap-2">
          <h2 className="text-[16px] text-ink">Les règles du CV : {nomPays}</h2>
          {regles.format ? <p className="text-petit font-medium text-ink">{regles.format}</p> : null}
          <ul className="flex flex-col gap-1">
            {regles.regles.map((r) => (
              <li key={r} className="flex items-start gap-2 text-petit text-ink-muted">
                <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" />
                {r}
              </li>
            ))}
          </ul>
          {regles.source ? (
            <a href={regles.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-1 text-mention font-medium text-green-700 underline">
              Source officielle <ArrowUpRight aria-hidden size={14} />
            </a>
          ) : null}
        </Carte>
      ) : null}

      <p className="text-mention text-ink-muted">
        L&apos;aide de l&apos;IA réécrit ou traduit votre texte : elle n&apos;ajoute ni chiffre, ni diplôme, ni employeur. Votre texte lui est envoyé sans votre nom ni vos coordonnées. Un CV dit toujours la vérité : tout ce qui y est écrit peut être
        vérifié par l&apos;employeur et par le consulat.
      </p>
    </div>
  );
}


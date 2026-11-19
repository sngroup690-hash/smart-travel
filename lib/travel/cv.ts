// Le CV de la personne : ce qu'il contient, comment on le relit, et ce que le pays visé attend.
// Rien ici n'invente un fait : les contrôles ne font que signaler ce qui manque ou ce qui ne se fait pas dans le pays.
// Les règles détaillées de chaque pays (avec leur source) sont dans la base (tv_destinations.cv) et s'affichent à côté.

import type { Reponses } from "./types";
import type { ModeleCv } from "./cv-modeles";

export type Experience = { poste: string; employeur: string; lieu: string; debut: string; fin: string; enCours: boolean; taches: string[] };
export type Formation = { diplome: string; etablissement: string; lieu: string; debut: string; fin: string; detail: string };
export type NiveauLangue = "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | "Langue maternelle";
export type LangueCv = { langue: string; niveau: NiveauLangue };
export type LangueDuCv = "fr" | "en" | "de" | "it";

export type Cv = {
  identite: {
    prenom: string;
    nom: string;
    /** Le poste visé, écrit en haut du CV. */
    titre: string;
    email: string;
    telephone: string;
    ville: string;
    pays: string;
    /** AAAA-MM-JJ. Affichée seulement dans les pays où c'est l'usage. */
    naissance: string;
    nationalite: string;
    lien: string;
  };
  /** Petite photo (image réduite dans le téléphone). Affichée seulement dans les pays où c'est l'usage. */
  photo: string;
  resume: string;
  experiences: Experience[];
  formations: Formation[];
  competences: string[];
  langues: LangueCv[];
  certifications: string[];
  centres: string[];
  /** Langue dans laquelle le CV est écrit. */
  langueCv: LangueDuCv;
  /** Design choisi parmi les modèles de Smart Design (null = feuille simple, une colonne). */
  modele: ModeleCv | null;
};

export const NIVEAUX: NiveauLangue[] = ["A1", "A2", "B1", "B2", "C1", "C2", "Langue maternelle"];
export const LANGUES_DU_CV: { code: LangueDuCv; nom: string }[] = [
  { code: "fr", nom: "Français" },
  { code: "en", nom: "Anglais" },
  { code: "de", nom: "Allemand" },
  { code: "it", nom: "Italien" },
];

/** Ce que le pays attend. Résumé des règles vérifiées de la base, pour les contrôles automatiques. */
export type Norme = { photo: boolean; naissance: boolean; signature: boolean; pages: number; langues: LangueDuCv[] };
const NORME_PAR_DEFAUT: Norme = { photo: false, naissance: false, signature: false, pages: 2, langues: ["en"] };
export const NORMES: Record<string, Norme> = {
  CA: { photo: false, naissance: false, signature: false, pages: 2, langues: ["fr", "en"] },
  AU: { photo: false, naissance: false, signature: false, pages: 3, langues: ["en"] },
  GB: { photo: false, naissance: false, signature: false, pages: 2, langues: ["en"] },
  DE: { photo: true, naissance: true, signature: true, pages: 2, langues: ["de", "en"] },
  LU: { photo: true, naissance: false, signature: false, pages: 2, langues: ["fr", "en", "de"] },
  FR: { photo: false, naissance: false, signature: false, pages: 2, langues: ["fr"] },
  BE: { photo: false, naissance: false, signature: false, pages: 2, langues: ["fr", "en"] },
  IT: { photo: false, naissance: true, signature: false, pages: 2, langues: ["it", "en"] },
  TR: { photo: false, naissance: false, signature: false, pages: 2, langues: ["en"] },
  CN: { photo: false, naissance: false, signature: false, pages: 2, langues: ["en"] },
};
export const normeDe = (destination: string | null | undefined): Norme => NORMES[destination ?? ""] ?? NORME_PAR_DEFAUT;

export const CV_VIDE: Cv = {
  identite: { prenom: "", nom: "", titre: "", email: "", telephone: "", ville: "", pays: "", naissance: "", nationalite: "", lien: "" },
  photo: "",
  resume: "",
  experiences: [],
  formations: [],
  competences: [],
  langues: [],
  certifications: [],
  centres: [],
  langueCv: "fr",
  modele: null,
};

const MAX = { experiences: 12, formations: 8, taches: 8, competences: 24, langues: 8, certifications: 10, centres: 8 };

const texte = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const bloc = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "");
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const objet = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
/** « 2021-03 » (année et mois) ou vide. */
const mois = (v: unknown): string => (typeof v === "string" && /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(v) ? v : "");
const jour = (v: unknown): string => (typeof v === "string" && /^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) ? v : "");
const textes = (v: unknown, max: number, longueur: number): string[] => [...new Set(liste(v).map((x) => texte(x, longueur)).filter(Boolean))].slice(0, max);

function modeleValable(v: unknown): ModeleCv | null {
  const m = objet(v);
  const style = Number(m.style);
  if (!Number.isInteger(style) || style < 0 || style > 9 || typeof m.couleur !== "string" || !/^[a-z]{2,12}$/.test(m.couleur)) return null;
  return { style, couleur: m.couleur, police: m.police === "montserrat" ? "montserrat" : "jakarta" };
}

/** Remet un CV lu dans la base ou rendu par l'IA à la bonne forme : tout ce qui dépasse ou n'a pas le bon type est écarté. */
export function nettoyerCv(v: unknown): Cv {
  const d = objet(v);
  const i = objet(d.identite);
  const photo = typeof d.photo === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.photo) && d.photo.length < 40_000 ? d.photo : "";
  return {
    identite: {
      prenom: texte(i.prenom, 50),
      nom: texte(i.nom, 50),
      titre: texte(i.titre, 90),
      email: texte(i.email, 120),
      telephone: texte(i.telephone, 30),
      ville: texte(i.ville, 60),
      pays: texte(i.pays, 60),
      naissance: jour(i.naissance),
      nationalite: texte(i.nationalite, 40),
      lien: /^https?:\/\/[^\s<>"']+$/i.test(texte(i.lien, 200)) ? texte(i.lien, 200) : "",
    },
    photo,
    resume: bloc(d.resume, 700),
    experiences: liste(d.experiences)
      .map((x) => {
        const e = objet(x);
        return { poste: texte(e.poste, 90), employeur: texte(e.employeur, 90), lieu: texte(e.lieu, 60), debut: mois(e.debut), fin: e.enCours === true ? "" : mois(e.fin), enCours: e.enCours === true, taches: textes(e.taches, MAX.taches, 220) };
      })
      .filter((e) => e.poste || e.employeur)
      .slice(0, MAX.experiences),
    formations: liste(d.formations)
      .map((x) => {
        const f = objet(x);
        return { diplome: texte(f.diplome, 120), etablissement: texte(f.etablissement, 120), lieu: texte(f.lieu, 60), debut: mois(f.debut), fin: mois(f.fin), detail: texte(f.detail, 200) };
      })
      .filter((f) => f.diplome || f.etablissement)
      .slice(0, MAX.formations),
    competences: textes(d.competences, MAX.competences, 60),
    langues: liste(d.langues)
      .map((x) => {
        const l = objet(x);
        return { langue: texte(l.langue, 30), niveau: (NIVEAUX as string[]).includes(String(l.niveau)) ? (l.niveau as NiveauLangue) : "B1" };
      })
      .filter((l) => l.langue)
      .slice(0, MAX.langues),
    certifications: textes(d.certifications, MAX.certifications, 140),
    centres: textes(d.centres, MAX.centres, 60),
    langueCv: (["fr", "en", "de", "it"] as string[]).includes(String(d.langueCv)) ? (d.langueCv as LangueDuCv) : "fr",
    modele: modeleValable(d.modele),
  };
}

/** Premier CV : ce que le questionnaire sait déjà (ville, langues), dans la langue attendue par le pays visé. */
export function cvDeDepart(reponses: Pick<Reponses, "villeDepart" | "langues" | "destination">, email: string | null, nomPays: string): Cv {
  return {
    ...CV_VIDE,
    identite: { ...CV_VIDE.identite, email: email ?? "", ville: reponses.villeDepart ?? "", pays: nomPays },
    langues: reponses.langues.slice(0, MAX.langues).map((langue) => ({ langue, niveau: langue === "Français" ? "Langue maternelle" : "B1" })),
    langueCv: normeDe(reponses.destination).langues[0],
  };
}

/** Les sept rubriques du CV, dans l'ordre où on les remplit, avec ce qui est fait. */
export function rubriques(cv: Cv): { cle: string; nom: string; faite: boolean }[] {
  const i = cv.identite;
  return [
    { cle: "identite", nom: "Coordonnées", faite: Boolean(i.prenom && i.nom && i.email && i.telephone && i.ville) },
    { cle: "titre", nom: "Poste visé et présentation", faite: Boolean(i.titre && cv.resume.length >= 80) },
    { cle: "experiences", nom: "Expériences", faite: cv.experiences.length > 0 && cv.experiences.every((e) => e.poste && e.employeur && e.debut && (e.enCours || e.fin) && e.taches.length >= 2) },
    { cle: "formations", nom: "Diplômes et formations", faite: cv.formations.length > 0 && cv.formations.every((f) => f.diplome && f.etablissement && f.fin) },
    { cle: "competences", nom: "Compétences", faite: cv.competences.length >= 5 },
    { cle: "langues", nom: "Langues", faite: cv.langues.length > 0 },
    { cle: "plus", nom: "Certifications et centres d'intérêt", faite: cv.certifications.length + cv.centres.length > 0 },
  ];
}

/** Part du CV qui est remplie, de 0 à 1. La dernière rubrique est facultative : elle ne compte pas. */
export function avancementCv(cv: Cv): number {
  const r = rubriques(cv).slice(0, 6);
  return r.filter((x) => x.faite).length / r.length;
}

export type Remarque = { niveau: "bloquant" | "conseil"; rubrique: string; texte: string };

const enMois = (v: string): number | null => (v ? Number(v.slice(0, 4)) * 12 + Number(v.slice(5, 7)) : null);

/** Relecture automatique : ce qui manque, ce qui ne colle pas, et ce qui ne se fait pas dans le pays visé. */
export function relireCv(cv: Cv, destination: string | null | undefined, aujourdhui: Date): Remarque[] {
  const norme = normeDe(destination);
  const r: Remarque[] = [];
  const i = cv.identite;
  const ajouter = (niveau: Remarque["niveau"], rubrique: string, t: string) => r.push({ niveau, rubrique, texte: t });

  if (!i.prenom || !i.nom) ajouter("bloquant", "identite", "Écrivez votre prénom et votre nom, exactement comme sur le passeport.");
  if (!i.email) ajouter("bloquant", "identite", "Ajoutez une adresse e-mail : c'est par là que l'employeur répond.");
  else if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(i.email)) ajouter("bloquant", "identite", "L'adresse e-mail n'a pas la bonne forme.");
  else if (/(bg|boss|love|sexy|bebe|baby|king|queen|star|swag|thug|prince(sse)?|\d{4,})/i.test(i.email.split("@")[0])) ajouter("conseil", "identite", "Prenez une adresse e-mail sérieuse, du type prenom.nom : un surnom ou une suite de chiffres fait mauvaise impression.");
  if (!i.telephone) ajouter("bloquant", "identite", "Ajoutez votre numéro de téléphone, avec l'indicatif du pays.");
  else if (!/^\+/.test(i.telephone)) ajouter("conseil", "identite", "Écrivez le téléphone avec l'indicatif du pays (il commence par +) : l'employeur appelle de l'étranger.");
  if (!i.titre) ajouter("bloquant", "titre", "Écrivez le poste que vous visez en haut du CV, avec les mots de l'annonce.");
  if (cv.resume.length < 80) ajouter("conseil", "titre", "Ajoutez une courte présentation de quelques lignes : votre métier, vos années d'expérience, ce que vous apportez.");

  if (!cv.experiences.length) ajouter("conseil", "experiences", "Aucune expérience : ajoutez vos emplois, vos stages, vos projets ou votre bénévolat, même dans un cadre informel.");
  const debutActuel = aujourdhui.getFullYear() * 12 + aujourdhui.getMonth() + 1;
  cv.experiences.forEach((e, n) => {
    const nom = e.poste || `Expérience ${n + 1}`;
    if (!e.debut || (!e.enCours && !e.fin)) ajouter("bloquant", "experiences", `« ${nom} » : indiquez le mois et l'année de début et de fin.`);
    const d = enMois(e.debut);
    const f = e.enCours ? debutActuel : enMois(e.fin);
    if (d !== null && f !== null && f < d) ajouter("bloquant", "experiences", `« ${nom} » : la fin est avant le début.`);
    if (d !== null && d > debutActuel) ajouter("bloquant", "experiences", `« ${nom} » : la date de début est dans le futur.`);
    if (!e.employeur) ajouter("conseil", "experiences", `« ${nom} » : nommez l'employeur ou le client.`);
    if (e.taches.length < 2) ajouter("conseil", "experiences", `« ${nom} » : décrivez au moins deux choses que vous avez faites, avec un résultat quand c'est possible.`);
  });
  // Trou de plus de six mois entre deux expériences : un recruteur le voit tout de suite.
  const periodes = cv.experiences
    .map((e) => ({ d: enMois(e.debut), f: e.enCours ? debutActuel : enMois(e.fin) }))
    .filter((p): p is { d: number; f: number } => p.d !== null && p.f !== null && p.f >= p.d)
    .sort((a, b) => a.d - b.d);
  let fin = periodes[0]?.f ?? 0;
  for (const p of periodes.slice(1)) {
    if (p.d - fin > 6) {
      ajouter("conseil", "experiences", "Il y a un trou de plus de six mois entre deux expériences : dites ce que vous faisiez (formation, projet personnel, recherche d'emploi).");
      break;
    }
    fin = Math.max(fin, p.f);
  }

  if (!cv.formations.length) ajouter("conseil", "formations", "Ajoutez votre diplôme le plus élevé, avec l'établissement et l'année.");
  cv.formations.forEach((f, n) => {
    if (!f.fin) ajouter("conseil", "formations", `« ${f.diplome || `Formation ${n + 1}`} » : indiquez l'année d'obtention.`);
  });
  if (cv.competences.length < 5) ajouter("conseil", "competences", "Listez au moins cinq compétences, avec les mots exacts des annonces de votre métier.");
  if (!cv.langues.length) ajouter("conseil", "langues", "Indiquez vos langues avec un niveau honnête : il sera vérifié en entretien.");

  // Ce que le pays visé attend
  if (!norme.photo && cv.photo) ajouter("conseil", "identite", "Dans ce pays, on ne met pas de photo sur le CV : elle ne sera pas imprimée.");
  if (norme.photo && !cv.photo) ajouter("conseil", "identite", "Dans ce pays, la photo est d'usage : ajoutez une photo professionnelle, de face, sur fond neutre.");
  if (!norme.naissance && i.naissance) ajouter("conseil", "identite", "Dans ce pays, on n'écrit pas sa date de naissance sur le CV : elle ne sera pas imprimée.");
  if (!norme.langues.includes(cv.langueCv)) ajouter("conseil", "titre", "Ce CV n'est pas écrit dans une langue attendue par le pays visé : faites-le traduire avec le bouton « Traduire ».");
  if (estimerPages(cv) > norme.pages) ajouter("conseil", "experiences", `Ce CV dépasse ${norme.pages} pages, la longueur d'usage dans ce pays : raccourcissez les expériences les plus anciennes.`);
  return r;
}

/** Nombre de pages A4 estimé (environ 52 lignes par page). */
export function estimerPages(cv: Cv): number {
  const lignes =
    8 +
    Math.ceil(cv.resume.length / 95) +
    cv.experiences.reduce((n, e) => n + 3 + e.taches.reduce((m, t) => m + Math.ceil(t.length / 90), 0), 0) +
    cv.formations.length * 3 +
    Math.ceil(cv.competences.join(", ").length / 95) +
    cv.langues.length +
    cv.certifications.length +
    (cv.centres.length ? 2 : 0) +
    10;
  return Math.max(1, Math.ceil(lignes / 52));
}

/** Les textes du CV qui se traduisent, dans un ordre fixe. Les noms propres (employeur, école, ville) et les dates n'en font pas partie. */
export function textesDuCv(cv: Cv): string[] {
  return [
    cv.identite.titre,
    cv.resume,
    ...cv.experiences.flatMap((e) => [e.poste, ...e.taches]),
    ...cv.formations.flatMap((f) => [f.diplome, f.detail]),
    ...cv.competences,
    ...cv.certifications,
    ...cv.centres,
  ];
}

/** Remet des textes traduits à leur place (même ordre que textesDuCv). Un texte vide en entrée reste vide : l'IA ne le reçoit pas. */
export function avecTextes(cv: Cv, traduits: string[], langue: LangueDuCv): Cv {
  const file = [...traduits];
  const suivant = (ancien: string): string => {
    const t = file.shift();
    return typeof t === "string" && t.trim() ? t.trim() : ancien;
  };
  return nettoyerCv({
    ...cv,
    identite: { ...cv.identite, titre: suivant(cv.identite.titre) },
    resume: suivant(cv.resume),
    experiences: cv.experiences.map((e) => ({ ...e, poste: suivant(e.poste), taches: e.taches.map(suivant) })),
    formations: cv.formations.map((f) => ({ ...f, diplome: suivant(f.diplome), detail: suivant(f.detail) })),
    competences: cv.competences.map(suivant),
    certifications: cv.certifications.map(suivant),
    centres: cv.centres.map(suivant),
    langueCv: langue,
  });
}

/** « 2021-03 » → « 03/2021 ». */
export const moisCourt = (v: string): string => (/^\d{4}-\d{2}$/.test(v) ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : "");

/** Les titres des rubriques, dans la langue du CV. */
export const TITRES: Record<LangueDuCv, { profil: string; experiences: string; formations: string; competences: string; langues: string; certifications: string; centres: string; aujourdhui: string; ne: string; nationalite: string; maternelle: string }> = {
  fr: { profil: "Profil", experiences: "Expérience professionnelle", formations: "Formation", competences: "Compétences", langues: "Langues", certifications: "Certifications", centres: "Centres d'intérêt", aujourdhui: "aujourd'hui", ne: "Date de naissance", nationalite: "Nationalité", maternelle: "langue maternelle" },
  en: { profil: "Profile", experiences: "Work experience", formations: "Education", competences: "Skills", langues: "Languages", certifications: "Certifications", centres: "Interests", aujourdhui: "present", ne: "Date of birth", nationalite: "Nationality", maternelle: "native" },
  de: { profil: "Profil", experiences: "Berufserfahrung", formations: "Ausbildung", competences: "Kenntnisse", langues: "Sprachkenntnisse", certifications: "Zertifikate", centres: "Interessen", aujourdhui: "heute", ne: "Geburtsdatum", nationalite: "Staatsangehörigkeit", maternelle: "Muttersprache" },
  it: { profil: "Profilo", experiences: "Esperienza professionale", formations: "Istruzione e formazione", competences: "Competenze", langues: "Lingue", certifications: "Certificazioni", centres: "Interessi", aujourdhui: "oggi", ne: "Data di nascita", nationalite: "Nazionalità", maternelle: "madrelingua" },
};

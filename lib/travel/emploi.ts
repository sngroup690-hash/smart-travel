// Espace emploi, côté navigateur : les offres pour moi, mes candidatures, mon CV, les notifications.
// Les offres sont collectées par le relais auprès de sources publiques : chacune garde le lien vers l'annonce d'origine.
// La base décide de ce qui est visible (fonction tv_offres_pour_moi) ; le relais traduit le métier et aide à écrire le CV.

import { supabase } from "../supabase";
import { nettoyerCv, type Cv } from "./cv";

export type Genre = "emploi" | "formation";

export type Offre = {
  id: string;
  genre: Genre;
  titre: string;
  employeur: string;
  lieu: string;
  resume: string;
  url: string;
  /** Langue de l'annonce : fr, en, de, it… */
  langue: string;
  /** Vrai quand la source dit que l'employeur recrute aussi à l'étranger. */
  visa: boolean;
  source: string;
  publieeLe: string | null;
  nouvelle: boolean;
  gardee: boolean;
  /** Identifiant de ma candidature à cette offre, si j'en ai noté une. */
  candidature: string | null;
};

export type MesOffres = {
  profil: boolean;
  /** Vrai avec la formule Complet ou pendant l'essai : toutes les offres sont visibles. */
  complet: boolean;
  destination: string;
  domaine: string;
  metier: string;
  sansDiplome: boolean;
  motsCles: string[];
  alertes: boolean;
  parEmail: boolean;
  /** Nombre d'offres qui correspondent, même quand seules quelques-unes sont montrées. */
  total: number;
  offres: Offre[];
};

/** D'où vient chaque offre : le nom affiché sous l'annonce. */
export const SOURCES: Record<string, string> = {
  arbeitsagentur: "Agence fédérale pour l'emploi (Allemagne)",
  arbeitnow: "Arbeitnow (offres avec parrainage de visa)",
  eures: "EURES, portail européen de l'emploi",
  "workforce-australia": "Workforce Australia (gouvernement australien)",
  "guichet-emplois": "Guichet-Emplois (gouvernement du Canada)",
  himalayas: "Himalayas (offres tech et télétravail)",
  remotive: "Remotive (offres 100 % télétravail)",
  jobicy: "Jobicy (offres télétravail dans le monde)",
  "fne-cameroun": "FNE, Fonds National de l'Emploi (Cameroun, service public gratuit)",
  "emploi-cm": "Emploi.cm",
  "emploi-ci": "Emploi.ci",
  africarrieres: "Africarrières (annonces notées « fiables » ou « vérifiées »)",
  "cameroon-desks": "Cameroon Desk",
  goafrica: "GoAfrica (annuaire des entreprises africaines)",
  freelancer: "Freelancer.com (missions freelance)",
  codeur: "Codeur.com (missions freelance en français)",
  "telegram-fne-bafia": "Affiche relayée par l'agence FNE de Bafia",
  minajobs: "MinaJobs (Cameroun)",
  jobincamer: "JobInCamer (Cameroun)",
  kamerpower: "KamerPower (Cameroun)",
  "fundsforngos-cm": "FundsForNGOs (postes en ONG au Cameroun)",
  ngojobsinafrica: "NGO Jobs in Africa (postes en ONG)",
  emploitogo: "EmploiTogo",
  "l-frii": "L-Frii (avis de recrutement en Afrique centrale et de l'Ouest)",
  lesopportunites: "Les Opportunités",
  reliefweb: "ReliefWeb (Nations unies, postes humanitaires)",
};

// ---------------------------------------------------------------- Offres dans mon pays (19/11)
/** Pays dont on rassemble les offres locales (le code REMOTE = travail à distance et missions freelance). */
export const PAYS_LOCAUX: Record<string, string> = {
  CM: "Cameroun", CI: "Côte d'Ivoire", SN: "Sénégal", CG: "Congo", CD: "RD Congo", GA: "Gabon", BJ: "Bénin", TG: "Togo", ML: "Mali", BF: "Burkina Faso",
  GN: "Guinée", NE: "Niger", TD: "Tchad", MG: "Madagascar", MA: "Maroc", RW: "Rwanda", CF: "Centrafrique", REMOTE: "À distance et freelance",
};
export type OffreLocale = { id: string; titre: string; employeur: string; lieu: string; resume: string; url: string; source: string; publieeLe: string | null; dateLimite: string | null; pays: string; nouvelle: boolean; pourMoi: boolean; image: string | null };
export type OffresPays = { pays: string; complet: boolean; total: number; offres: OffreLocale[]; paysDispo: { code: string; n: number }[]; villes: { cle: string; nom: string; n: number }[] };
/** Minuscules et sans accents : c'est la forme sous laquelle les offres sont rangées. */
export const motRecherche = (t: string): string => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim().slice(0, 60);

/** `ville` : la clé d'une ville renvoyée dans `villes` (vide = tout le pays). */
export async function lireOffresPays(pays: string | null, mot = "", ville = ""): Promise<OffresPays> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_offres_pays", { p_pays: pays ?? "", p_mot: motRecherche(mot), p_limite: 120, p_ville: ville });
  if (error) throw error;
  const d = (data ?? {}) as Ligne;
  return {
    pays: texte(d.pays) || "CM",
    complet: d.complet === true,
    total: typeof d.total === "number" ? d.total : 0,
    offres: liste(d.offres).map((x) => {
      const o = x as Ligne;
      return { id: texte(o.id), titre: texte(o.titre), employeur: texte(o.employeur), lieu: texte(o.lieu), resume: texte(o.resume), url: texte(o.url), source: texte(o.source),
        publieeLe: texte(o.publieeLe) || null, dateLimite: texte(o.dateLimite) || null, pays: texte(o.pays), nouvelle: o.nouvelle === true, pourMoi: o.pourMoi === true, image: texte(o.image) || null };
    }),
    villes: liste(d.villes).map((x) => ({ cle: texte((x as Ligne).cle), nom: texte((x as Ligne).nom), n: Number((x as Ligne).n) || 0 })).filter((v) => v.cle && v.nom),
    paysDispo: liste(d.paysDispo).map((x) => ({ code: texte((x as Ligne).code), n: Number((x as Ligne).n) || 0 })).filter((p) => p.code in PAYS_LOCAUX),
  };
}

/** Une offre en entier, pour sa page /emploi/offre/<id>. */
export type OffreDetail = OffreLocale & { genre: Genre; langue: string; ouverte: boolean };
export async function lireOffre(id: string): Promise<OffreDetail | null> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_offre_detail", { p_id: id });
  if (error) throw error;
  if (!data || typeof data !== "object") return null;
  const o = data as Ligne;
  return {
    id: texte(o.id), genre: o.genre === "formation" ? "formation" : "emploi", titre: texte(o.titre), employeur: texte(o.employeur), lieu: texte(o.lieu), resume: texte(o.resume),
    url: texte(o.url), image: texte(o.image) || null, langue: texte(o.langue), source: texte(o.source), pays: texte(o.pays), publieeLe: texte(o.publieeLe) || null,
    dateLimite: texte(o.dateLimite) || null, nouvelle: false, pourMoi: false, ouverte: o.active === true,
  };
}
/** Les moyens de postuler écrits dans l'annonce : adresses e-mail, numéros (Cameroun et autres) et liens. */
export function contactsDe(t: string): { emails: string[]; telephones: string[]; liens: string[] } {
  const emails = [...new Set(t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [])].slice(0, 6);
  const telephones = [...new Set((t.match(/(?:\+?\d{3}[\s.]?)?(?:\(?\d{1,3}\)?[\s.-]?)?\d{2,3}(?:[\s.-]?\d{2,3}){2,4}/g) ?? [])
    .map((x) => x.replace(/[^\d+]/g, "")).filter((x) => x.replace("+", "").length >= 9 && x.replace("+", "").length <= 13))].slice(0, 6);
  const liens = [...new Set((t.match(/https?:\/\/[^\s,;)»"]+/g) ?? []).map((x) => x.replace(/[.]+$/, "")))].slice(0, 4);
  return { emails, telephones, liens };
}
/** Numéro complet : 9 chiffres = Cameroun (indicatif 237 ajouté). */
export const numeroComplet = (tel: string): string => {
  const n = tel.replace(/\D/g, "");
  return n.length === 9 ? `237${n}` : n;
};
/** Un mobile (WhatsApp possible) : au Cameroun, les mobiles commencent par 6. */
export const estMobile = (tel: string): boolean => {
  const n = numeroComplet(tel);
  return !n.startsWith("237") || n.slice(3).startsWith("6");
};
export const lienWhatsApp = (tel: string): string => `https://wa.me/${numeroComplet(tel)}`;

export type FicheEntreprise = { nom: string; trouve: boolean; resume: string; activite: string; creation: string; taille: string; implantation: string; valeurs: string[]; actualites: string[]; sources: string[]; reseaux: { plateforme: string; url: string }[];
  /** Coordonnées trouvées par Smart Travel, chacune avec sa source. */
  adresse: { texte: string; source: string } | null; telephone: { texte: string; source: string } | null; site: string;
  /** Les sources où la recherche a été faite (affichées quand rien n'est trouvé). */
  sourcesCherchees: string[] };
const coordonnee = (v: unknown): { texte: string; source: string } | null => {
  const x = v as Ligne | null;
  return x && typeof x === "object" && texte(x.texte) ? { texte: texte(x.texte), source: /^https?:\/\//.test(texte(x.source)) ? texte(x.source) : "" } : null;
};
export type FicheOffre = { entreprise: FicheEntreprise | null; cherche: string[]; employeType: string; motsCles: string[]; cv: string[]; lettre: string[]; objetMail: string; entretien: string[]; vigilance: string[] };
const textes = (v: unknown): string[] => liste(v).map(texte).filter(Boolean);
function lireFicheBrute(d: Ligne): FicheOffre {
  const e = d.entreprise as Ligne | null | undefined;
  return {
    entreprise: e && typeof e === "object" ? { nom: texte(e.nom), trouve: e.trouve === true, resume: texte(e.resume), activite: texte(e.activite), creation: texte(e.creation), taille: texte(e.taille),
      implantation: texte(e.implantation), valeurs: textes(e.valeurs), actualites: textes(e.actualites), sources: textes(e.sources).filter((u) => /^https?:\/\//.test(u)),
      reseaux: liste(e.reseaux).map((x) => ({ plateforme: texte((x as Ligne).plateforme), url: texte((x as Ligne).url) })).filter((x) => x.plateforme && /^https:\/\//.test(x.url)),
      adresse: coordonnee(e.adresse), telephone: coordonnee(e.telephone), site: /^https:\/\//.test(texte(e.site)) ? texte(e.site) : "", sourcesCherchees: textes(e.cherche) } : null,
    cherche: textes(d.cherche), employeType: texte(d.employeType), motsCles: textes(d.motsCles), cv: textes(d.cv), lettre: textes(d.lettre), objetMail: texte(d.objetMail),
    entretien: textes(d.entretien), vigilance: textes(d.vigilance),
  };
}
/** Fiche « Bien postuler » construite dans le navigateur, sans IA, à partir de l'annonce : le dernier filet, pour qu'aucune erreur ne s'affiche jamais. */
export function ficheDeSecours(o: { titre: string; employeur: string; resume: string }): FicheOffre {
  const titre = o.titre, employeur = o.employeur.replace(/\s*\([^)]*\)\s*/g, " ").trim(), chez = employeur ? ` chez ${employeur}` : "";
  const exigences = o.resume.split(/\s*(?:·|\.|;|\n)\s+/).map((x) => x.trim())
    .filter((x) => x.length > 12 && /profil|comp[ée]tence|exp[ée]rience|dipl[ôo]me|bac|licence|master|ma[îi]tris|niveau|langue|bilingue|permis|qualit/i.test(x)).slice(0, 5);
  const vides = new Set("avec dans pour vous nous votre notre leurs elles sont avoir moins toute toutes cette afin ainsi entre comme aussi poste offre candidature limite envoyer adresse".split(" "));
  const compte = new Map<string, number>();
  for (const m of `${titre} ${titre} ${o.resume}`.toLowerCase().split(/[^\p{L}]+/u)) if (m.length >= 5 && !vides.has(m)) compte.set(m, (compte.get(m) ?? 0) + 1);
  return {
    entreprise: null,
    cherche: exigences.length ? exigences : [`Une personne capable de tenir le poste « ${titre} »${chez}.`, "Quelqu'un de sérieux, disponible, qui montre ce qu'il a déjà fait de concret."],
    employeType: `La personne idéale pour « ${titre} »${chez} remplit les exigences de l'annonce, le montre avec des exemples concrets de son parcours et explique pourquoi ce poste et cette entreprise l'intéressent.`,
    motsCles: [...compte.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m]) => m),
    cv: [`Mettez en haut du CV le titre exact du poste : « ${titre} ».`, "Reprenez les mots de l'annonce dans votre profil et vos expériences, avec vos propres faits.",
      "Pour chaque expérience, une ligne qui commence par un verbe d'action et dit ce que vous avez obtenu.", "Gardez seulement ce qui sert ce poste ; une à deux pages au plus."],
    lettre: [`Première phrase : le poste visé (« ${titre} ») et où vous avez vu l'offre.`, "Un exemple précis de votre parcours qui répond à ce que l'annonce demande.",
      `Une phrase sur ce qui vous attire${chez || " dans cette entreprise"}.`, "Fin : votre disponibilité pour un entretien et vos remerciements."],
    objetMail: `Candidature – ${titre}`,
    entretien: ["Présentez-vous en deux minutes.", `Pourquoi voulez-vous ce poste de « ${titre} » ?`, "Racontez une situation difficile que vous avez réglée.", "Quelles sont vos disponibilités ?"],
    vigilance: ["N'envoyez pas de copie de pièce d'identité ou de données bancaires avant un entretien.", "Une vraie entreprise ne vous demande jamais d'argent pour postuler, passer un entretien ou être embauché."],
  };
}
/** La fiche « Bien postuler » : déjà prête en base, sinon préparée par le relais (recherches sur l'entreprise, puis conseils pour cette offre).
 *  Règle de Frank (19/11) : elle ne doit jamais échouer. Trois essais espacés, puis, en dernier recours, la fiche construite sans IA. */
export async function lireFiche(offreId: string, offre?: { titre: string; employeur: string; resume: string }): Promise<FicheOffre> {
  for (let essai = 0; essai < 3; essai++) {
    try {
      const base = await supabase();
      const { data } = await base.rpc("tv_fiche_offre", { p_offre: offreId });
      if (data && typeof data === "object") return lireFicheBrute(data as Ligne);
      const { statut, rep } = await demander("fiche", { offreId });
      if (statut === 200) return lireFicheBrute(rep);
    } catch {
      /* réseau coupé ou réponse trop lente : nouvel essai */
    }
    if (essai < 2) await new Promise((ok) => setTimeout(ok, 8000));
  }
  if (offre) return ficheDeSecours(offre);
  throw new Error("La fiche se prépare encore. Rouvrez la page dans un instant.");
}

/** Pays pour lesquels une source d'offres publique est branchée. Ailleurs, on renvoie vers les portails officiels. */
export const PAYS_AVEC_OFFRES = ["DE", "LU", "FR", "BE", "IT", "AU", "CA", "PT", "ES", "NL", "PL", "IE", "CH", "GB"];
/** Pays où des formations en alternance payées sont proposées (source : agence allemande). */
export const PAYS_AVEC_FORMATIONS = ["DE"];

export const LANGUES_ANNONCE: Record<string, string> = { fr: "en français", en: "en anglais", de: "en allemand", it: "en italien", nl: "en néerlandais", lb: "en luxembourgeois" };

export type Statut = "a_envoyer" | "envoyee" | "relancee" | "entretien" | "refusee" | "acceptee";
export const STATUTS: { code: Statut; nom: string }[] = [
  { code: "a_envoyer", nom: "À envoyer" },
  { code: "envoyee", nom: "Envoyée" },
  { code: "relancee", nom: "Relancée" },
  { code: "entretien", nom: "Entretien" },
  { code: "acceptee", nom: "Acceptée" },
  { code: "refusee", nom: "Refusée" },
];
export const nomStatut = (s: Statut): string => STATUTS.find((x) => x.code === s)?.nom ?? s;

export type Candidature = {
  id: string;
  offreId: string | null;
  titre: string;
  employeur: string;
  lieu: string;
  url: string;
  statut: Statut;
  /** AAAA-MM-JJ */
  envoyeeLe: string | null;
  relanceLe: string | null;
  note: string;
  majLe: string;
};

type Ligne = Record<string, unknown>;
const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function offre(v: unknown): Offre | null {
  const o = (v ?? {}) as Ligne;
  const url = texte(o.url);
  if (!texte(o.id) || !texte(o.titre) || !/^https:\/\//.test(url)) return null;
  return {
    id: texte(o.id),
    genre: o.genre === "formation" ? "formation" : "emploi",
    titre: texte(o.titre),
    employeur: texte(o.employeur),
    lieu: texte(o.lieu),
    resume: texte(o.resume),
    url,
    langue: texte(o.langue),
    visa: o.visa === true,
    source: texte(o.source),
    publieeLe: texte(o.publieeLe) || null,
    nouvelle: o.nouvelle === true,
    gardee: o.gardee === true,
    candidature: texte(o.candidature) || null,
  };
}

export async function lireOffres(genre: Genre = "emploi"): Promise<MesOffres> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_offres_pour_moi", { p_limite: 40, p_genre: genre });
  if (error) throw error;
  const d = (data ?? {}) as Ligne;
  return {
    profil: d.profil === true,
    complet: d.complet === true,
    destination: texte(d.destination),
    domaine: texte(d.domaine),
    metier: texte(d.metier),
    sansDiplome: d.sansDiplome === true,
    motsCles: liste(d.motsCles).map(texte).filter(Boolean),
    alertes: d.alertes !== false,
    parEmail: d.parEmail === true,
    total: typeof d.total === "number" ? d.total : 0,
    offres: liste(d.offres).map(offre).filter((o): o is Offre => o !== null),
  };
}

/** Garder une offre, l'écarter, ou la remettre dans la liste (etat null). */
export async function marquerOffre(offreId: string, etat: "gardee" | "ecartee" | null): Promise<void> {
  const base = await supabase();
  const { error } = etat
    ? await base.from("tv_offres_suivi").upsert({ offre_id: offreId, etat, maj_le: new Date().toISOString() }, { onConflict: "user_id,offre_id" })
    : await base.from("tv_offres_suivi").delete().eq("offre_id", offreId);
  if (error) throw error;
}

/** Portails d'emploi officiels du pays visé (déjà vérifiés dans la base), pour les pays sans source branchée. */
export async function lirePortails(destination: string): Promise<{ nom: string; url: string; note: string }[]> {
  const base = await supabase();
  const { data, error } = await base.from("tv_destinations").select("portails").eq("code", destination).maybeSingle();
  if (error) throw error;
  return liste((data as Ligne | null)?.portails)
    .map((p) => ({ nom: texte((p as Ligne).nom), url: texte((p as Ligne).url), note: texte((p as Ligne).note) }))
    .filter((p) => p.nom && /^https?:\/\//.test(p.url));
}

/** Règles de CV du pays visé (vérifiées, avec leur source). */
export async function lireReglesCv(destination: string): Promise<{ format: string; regles: string[]; source: string } | null> {
  const base = await supabase();
  const { data, error } = await base.from("tv_destinations").select("cv").eq("code", destination).maybeSingle();
  if (error) throw error;
  const cv = ((data as Ligne | null)?.cv ?? null) as Ligne | null;
  if (!cv) return null;
  return { format: texte(cv.format), regles: liste(cv.regles).map(texte).filter(Boolean), source: /^https?:\/\//.test(texte(cv.source)) ? texte(cv.source) : "" };
}

// ---------------------------------------------------------------- Candidatures
function candidature(v: unknown): Candidature {
  const c = (v ?? {}) as Ligne;
  return {
    id: texte(c.id),
    offreId: texte(c.offre_id) || null,
    titre: texte(c.titre),
    employeur: texte(c.employeur),
    lieu: texte(c.lieu),
    url: texte(c.url),
    statut: (STATUTS.some((s) => s.code === c.statut) ? c.statut : "a_envoyer") as Statut,
    envoyeeLe: texte(c.envoyee_le) || null,
    relanceLe: texte(c.relance_le) || null,
    note: texte(c.note),
    majLe: texte(c.maj_le),
  };
}

const COLONNES = "id, offre_id, titre, employeur, lieu, url, statut, envoyee_le, relance_le, note, maj_le";

export async function lireCandidatures(): Promise<Candidature[]> {
  const base = await supabase();
  const { data, error } = await base.from("tv_candidatures").select(COLONNES).order("maj_le", { ascending: false }).limit(300);
  if (error) throw error;
  return liste(data).map(candidature);
}

export async function creerCandidature(c: { offreId?: string | null; titre: string; employeur?: string; lieu?: string; url?: string; statut: Statut; envoyeeLe?: string | null }): Promise<Candidature> {
  const base = await supabase();
  const { data, error } = await base
    .from("tv_candidatures")
    .insert({ offre_id: c.offreId ?? null, titre: c.titre.trim().slice(0, 200), employeur: (c.employeur ?? "").trim().slice(0, 160), lieu: (c.lieu ?? "").trim().slice(0, 160), url: (c.url ?? "").trim().slice(0, 600), statut: c.statut, envoyee_le: c.envoyeeLe ?? null })
    .select(COLONNES)
    .single();
  if (error) throw error;
  return candidature(data);
}

export async function modifierCandidature(id: string, morceau: Partial<Pick<Candidature, "statut" | "envoyeeLe" | "relanceLe" | "note">>): Promise<Candidature> {
  const base = await supabase();
  const ligne: Ligne = {};
  if (morceau.statut) ligne.statut = morceau.statut;
  if ("envoyeeLe" in morceau) ligne.envoyee_le = morceau.envoyeeLe || null;
  if ("relanceLe" in morceau) ligne.relance_le = morceau.relanceLe || null;
  if (typeof morceau.note === "string") ligne.note = morceau.note.slice(0, 1500);
  const { data, error } = await base.from("tv_candidatures").update(ligne).eq("id", id).select(COLONNES).single();
  if (error) throw error;
  return candidature(data);
}

export async function supprimerCandidature(id: string): Promise<void> {
  const base = await supabase();
  const { error } = await base.from("tv_candidatures").delete().eq("id", id);
  if (error) throw error;
}

/** Nombre de jours entiers entre une date AAAA-MM-JJ et aujourd'hui. */
export function joursDepuis(date: string | null, aujourdhui: Date): number | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const d = new Date(`${date}T00:00:00`);
  const a = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  return Math.round((a.getTime() - d.getTime()) / 86_400_000);
}

/** Ce qu'il faut faire maintenant pour cette candidature, ou rien. Une relance se fait après dix jours sans réponse, une seule fois. */
export function prochainGeste(c: Pick<Candidature, "statut" | "envoyeeLe" | "relanceLe">, aujourdhui: Date): string {
  if (c.statut === "a_envoyer") return "À envoyer : adaptez votre CV à l'annonce, puis notez la date d'envoi.";
  if (c.statut === "envoyee") {
    const jours = joursDepuis(c.envoyeeLe, aujourdhui);
    if (jours !== null && jours >= JOURS_AVANT_RELANCE) return `Sans réponse depuis ${jours} jours : envoyez une relance courte et polie (message prêt ci-dessous).`;
    return "";
  }
  if (c.statut === "relancee") {
    const jours = joursDepuis(c.relanceLe, aujourdhui);
    if (jours !== null && jours >= 14) return "Toujours sans réponse après la relance : passez à d'autres offres, sans insister.";
    return "";
  }
  if (c.statut === "entretien") return "Entretien : préparez-le à voix haute, avec des exemples concrets.";
  return "";
}

/** Frank (19/11/2026) : on propose la relance 7 jours après l'envoi. */
export const JOURS_AVANT_RELANCE = 7;

/** Vrai quand la candidature attend une relance (envoyée il y a au moins 7 jours, pas encore relancée). */
export function aRelancer(c: Pick<Candidature, "statut" | "envoyeeLe">, aujourdhui: Date): boolean {
  const jours = joursDepuis(c.envoyeeLe, aujourdhui);
  return c.statut === "envoyee" && jours !== null && jours >= JOURS_AVANT_RELANCE;
}

/** Le message de relance prêt à envoyer : court, poli, sans insister. */
export function messageRelance(c: Pick<Candidature, "titre" | "employeur" | "envoyeeLe">, nomCandidat: string): { objet: string; texte: string } {
  const poste = c.titre.trim() || "le poste proposé";
  const quand = c.envoyeeLe && /^\d{4}-\d{2}-\d{2}$/.test(c.envoyeeLe) ? ` le ${c.envoyeeLe.slice(8, 10)}/${c.envoyeeLe.slice(5, 7)}/${c.envoyeeLe.slice(0, 4)}` : "";
  const signature = nomCandidat.trim();
  return {
    objet: `Suivi de ma candidature : ${poste}`,
    texte: [
      "Bonjour,",
      "",
      `Je me permets de revenir vers vous au sujet de ma candidature au poste de ${poste}${c.employeur.trim() ? ` chez ${c.employeur.trim()}` : ""}, envoyée${quand}.`,
      "Ce poste m'intéresse toujours beaucoup et je reste disponible pour un entretien, à la date qui vous convient.",
      "Je peux aussi vous renvoyer mon CV et ma lettre si besoin.",
      "",
      "Je vous remercie pour votre attention.",
      ...(signature ? ["", signature] : []),
    ].join("\n"),
  };
}

export const aujourdhuiIso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ---------------------------------------------------------------- CV
export async function lireCv(): Promise<Cv | null> {
  const base = await supabase();
  const { data, error } = await base.from("tv_cv").select("donnees").maybeSingle();
  if (error) throw error;
  return data ? nettoyerCv((data as Ligne).donnees) : null;
}

export async function enregistrerCv(userId: string, cv: Cv): Promise<void> {
  const base = await supabase();
  const { error } = await base.from("tv_cv").upsert({ user_id: userId, donnees: nettoyerCv(cv) }, { onConflict: "user_id" });
  if (error) throw error;
}

// ---------------------------------------------------------------- Relais (métier, aide au CV)
async function jeton(): Promise<string> {
  const base = await supabase();
  const { data } = await base.auth.getSession();
  const j = data.session?.access_token;
  if (!j) throw new Error("Votre connexion a expiré. Reconnectez-vous dans Profil.");
  return j;
}

export type ReponseRelais = Record<string, unknown> & { erreur?: string };

async function demander(action: "metier" | "cv" | "essai" | "fiche", corps: Ligne): Promise<{ statut: number; rep: ReponseRelais }> {
  const r = await fetch(`/api/emploi/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...corps, jeton: await jeton() }) });
  const rep = ((await r.json().catch(() => null)) ?? {}) as ReponseRelais;
  return { statut: r.status, rep };
}

/** Enregistre ce que la personne cherche. Le relais traduit le métier en mots de recherche et lance une première collecte. */
export async function reglerRecherche(choix: { metier: string } | { sansDiplome: true }): Promise<{ motsCles: string[]; trouvees: number; source: boolean }> {
  const { statut, rep } = await demander("metier", choix);
  if (statut !== 200) throw new Error(rep.erreur || "La recherche n'a pas pu être enregistrée. Réessayez.");
  return { motsCles: liste(rep.motsCles).map(texte), trouvees: typeof rep.trouvees === "number" ? rep.trouvees : 0, source: rep.source === true };
}

export type AideCv = { texte?: string; taches?: string[]; inchange?: boolean; message?: string; abonnement?: boolean };

/** L'IA réécrit une présentation ou une liste de tâches, sans rien ajouter. */
export async function ameliorer(genre: "resume" | "taches", source: string, poste: string, langue: string): Promise<AideCv> {
  const { statut, rep } = await demander("cv", { action: "ameliorer", genre, texte: source, poste, langue });
  if (statut !== 200) {
    const e = new Error(rep.erreur || "L'aide n'a pas pu répondre. Réessayez.") as Error & { abonnement?: boolean };
    e.abonnement = rep.abonnement === false;
    throw e;
  }
  return { texte: texte(rep.texte) || undefined, taches: liste(rep.taches).map(texte).filter(Boolean), inchange: rep.inchange === true, message: texte(rep.message) || undefined };
}

/** Traduit une liste de textes du CV (même nombre de textes en retour). */
export async function traduire(textes: string[], langue: string): Promise<string[]> {
  const { statut, rep } = await demander("cv", { action: "traduire", textes, langue });
  const traduits = liste(rep.textes).map(texte);
  if (statut !== 200 || traduits.length !== textes.length) throw new Error(rep.erreur || "La traduction n'a pas abouti. Réessayez dans une minute.");
  return traduits;
}

// ---------------------------------------------------------------- Alertes et notifications du téléphone
/** Règle les alertes. La ligne est créée par le relais au premier métier ; avant cela, on la crée ici. */
export async function reglerAlertes(userId: string, alertes: boolean, parEmail: boolean): Promise<void> {
  const base = await supabase();
  const { data, error } = await base.from("tv_emploi").update({ alertes, par_email: parEmail }).eq("user_id", userId).select("user_id");
  if (error) throw error;
  if (!data?.length) {
    const creation = await base.from("tv_emploi").insert({ user_id: userId, alertes, par_email: parEmail });
    if (creation.error) throw creation.error;
  }
}

export type EtatNotifications = "indisponible" | "a-installer" | "refusees" | "inactives" | "actives";

/** « a-installer » : sur iPhone, les notifications ne marchent que si l'application est ajoutée à l'écran d'accueil. */
export async function etatNotifications(): Promise<EtatNotifications> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return "indisponible";
  if (!("PushManager" in window) || !("Notification" in window)) {
    const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
    return iphone ? "a-installer" : "indisponible";
  }
  if (Notification.permission === "denied") return "refusees";
  const enregistrement = await navigator.serviceWorker.getRegistration();
  const abonnement = await enregistrement?.pushManager.getSubscription();
  return abonnement && Notification.permission === "granted" ? "actives" : "inactives";
}

/** Clé publique au format du navigateur. */
export function cleEnOctets(cle: string) {
  const b64 = cle.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(cle.length / 4) * 4, "=");
  const brut = atob(b64);
  const octets = new Uint8Array(new ArrayBuffer(brut.length));
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return octets;
}

/** À appeler sur un appui de bouton (les navigateurs le demandent). Rend le nouvel état. */
export async function activerNotifications(): Promise<EtatNotifications> {
  const etat = await etatNotifications();
  if (etat === "indisponible" || etat === "a-installer" || etat === "refusees") return etat;
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "refusees" : "inactives";
  const enregistrement = await navigator.serviceWorker.ready;
  const r = await fetch("/api/emploi/cle", { cache: "no-store" });
  const cle = texte(((await r.json().catch(() => null)) as Ligne | null)?.cle);
  if (!cle) throw new Error("Les notifications ne sont pas disponibles pour l'instant. Réessayez plus tard.");
  const abonnement = (await enregistrement.pushManager.getSubscription()) ?? (await enregistrement.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleEnOctets(cle) }));
  const json = abonnement.toJSON();
  const base = await supabase();
  const { error } = await base.rpc("tv_push_abonner", { p_endpoint: abonnement.endpoint, p_p256dh: json.keys?.p256dh ?? "", p_auth: json.keys?.auth ?? "" });
  if (error) throw error;
  return "actives";
}

export async function couperNotifications(): Promise<void> {
  const enregistrement = await navigator.serviceWorker.getRegistration();
  const abonnement = await enregistrement?.pushManager.getSubscription();
  if (!abonnement) return;
  const base = await supabase();
  await base.rpc("tv_push_desabonner", { p_endpoint: abonnement.endpoint });
  await abonnement.unsubscribe();
}

/** Envoie une notification d'essai à ce compte. Rend le nombre d'appareils qui l'ont reçue. */
export async function essayerNotification(): Promise<number> {
  const { statut, rep } = await demander("essai", {});
  if (statut !== 200) throw new Error(rep.erreur || "L'essai n'a pas pu partir.");
  return typeof rep.recues === "number" ? rep.recues : 0;
}

// Admin → Prospection emploi : les entreprises qui publient en ce moment des offres d'emploi (relevées par Smart Travel),
// leurs contacts lus dans les annonces, et le suivi de chaque prise de contact. Tout est vérifié par la base (tv_admin_*).

import { supabase } from "../supabase";

/** La page où les entreprises déposent leurs offres (1 000 FCFA par offre), construite par la session Smart Radar. */
export const LIEN_RECRUTEURS = "https://travel.smartbookcm.com/recruteurs";
export const PRIX_OFFRE = "1 000 FCFA";

export type StatutProspect = "a_contacter" | "contacte" | "interesse" | "inscrit" | "refus";
export const STATUTS_PROSPECT: { code: StatutProspect; nom: string }[] = [
  { code: "a_contacter", nom: "À contacter" },
  { code: "contacte", nom: "Contactée" },
  { code: "interesse", nom: "Intéressée" },
  { code: "inscrit", nom: "Inscrite" },
  { code: "refus", nom: "Refus" },
];

export type ProspectEmploi = {
  cle: string;
  entreprise: string;
  pays: string;
  offres: number;
  postes: string[];
  lien: string;
  image: string | null;
  sources: string;
  derniere: string | null;
  emails: string[];
  telephones: string[];
  statut: StatutProspect;
  note: string;
  contacteLe: string | null;
};

type Ligne = Record<string, unknown>;
const texte = (v: unknown) => (typeof v === "string" ? v : "");
const textes = (v: unknown) => (Array.isArray(v) ? v.map(texte).filter(Boolean) : []);

export async function lireProspectsEmploi(): Promise<ProspectEmploi[]> {
  const base = await supabase();
  const { data, error } = await base.rpc("tv_admin_prospects_emploi");
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map((x) => {
    const p = x as Ligne;
    const statut = texte(p.statut) as StatutProspect;
    return {
      cle: texte(p.cle), entreprise: texte(p.entreprise), pays: texte(p.pays), offres: Number(p.offres) || 0, postes: textes(p.postes), lien: texte(p.lien),
      image: texte(p.image) || null, sources: texte(p.sources), derniere: texte(p.derniere) || null, emails: textes(p.emails), telephones: textes(p.telephones),
      statut: STATUTS_PROSPECT.some((s) => s.code === statut) ? statut : "a_contacter", note: texte(p.note), contacteLe: texte(p.contacteLe) || null,
    };
  });
}

export async function suivreProspect(cle: string, statut: StatutProspect, note?: string): Promise<void> {
  const base = await supabase();
  const { error } = await base.rpc("tv_admin_prospect_emploi_suivi", { p_cle: cle, p_statut: statut, p_note: note ?? null });
  if (error) throw error;
}

/** Message WhatsApp prêt à envoyer (aucun chiffre inventé : seulement le prix réel et l'offre vue). */
export function messageWhatsApp(p: ProspectEmploi): string {
  const poste = p.postes[0] ? ` « ${p.postes[0]} »` : "";
  return [
    `Bonjour ${p.entreprise},`,
    `Je suis Frank Simo, de Smart Travel. Nous avons vu votre offre d'emploi${poste}.`,
    `Smart Travel aide les chercheurs d'emploi au Cameroun et en Afrique à trouver un poste : chaque personne voit d'abord les offres de son métier, avec l'affiche et les contacts de l'entreprise, et nous l'aidons à préparer un CV et une lettre adaptés à votre offre.`,
    `Vous pouvez publier vos offres directement chez nous pour ${PRIX_OFFRE} par offre : ${LIEN_RECRUTEURS}`,
    `Je reste disponible pour vous aider à publier la première.`,
  ].join("\n\n");
}

export const objetEmail = (p: ProspectEmploi) => `Publiez vos offres d'emploi sur Smart Travel (${PRIX_OFFRE} par offre) – ${p.entreprise}`;

// ---------------------------------------------------------------- Fichier pour Smart Radar (format donné par sa session, 19/11)
// CSV séparé par « ; », UTF-8 avec BOM, une ligne par entreprise :
// nom;secteur;ville;pays;telephone;whatsapp;email;site;source;lien_source;message_whatsapp;message_email
const SECTEURS: [string, RegExp][] = [
  ["finance", /banque|bank|finance|assurance|microfinance|cr[ée]dit|tr[ée]sorerie|comptab|audit/i],
  ["sante", /m[ée]dical|clinique|h[ôo]pital|sant[ée]|infirmi|pharma|sage-femme|soins|laboratoire/i],
  ["hotellerie", /h[ôo]tel|resort|auberge/i],
  ["restauration", /restaurant|cuisin|serveu|traiteur/i],
  ["education", /[ée]cole|lyc[ée]e|universit|enseign|formation|academy|acad[ée]mie/i],
  ["btp", /btp|g[ée]nie civil|construction|chantier|b[âa]timent|ing[ée]nieur structure/i],
  ["tech", /informatique|d[ée]veloppeur|r[ée]seau|t[ée]l[ée]com|digital|num[ée]rique|logiciel|web/i],
  ["voyage", /voyage|travel|tourisme|a[ée]rien/i],
  ["securite", /s[ée]curit[ée]|gardiennage/i],
  ["immobilier", /immobili/i],
  ["beaute", /beaut[ée]|esth[ée]ti|coiff/i],
  ["alimentation", /agroalimentaire|alimentaire|huilerie|boisson|brasserie|food/i],
  ["industrie", /industri|usine|[ée]nergie|solaire|[ée]lectrom[ée]cani/i],
  ["stations", /p[ée]trol|station-service/i],
];
const secteurDe = (p: ProspectEmploi) => SECTEURS.find(([, motif]) => motif.test(`${p.entreprise} ${p.postes.join(" ")}`))?.[0] ?? "";
const champ = (v: string) => (/[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const indicatif = (t: string) => { const n = t.replace(/\D/g, ""); return n.length === 9 ? `237${n}` : n; };
const estMobileNum = (n: string) => !n.startsWith("237") || n.slice(3).startsWith("6");

export function csvSmartRadar(liste: ProspectEmploi[]): string {
  const tete = "nom;secteur;ville;pays;telephone;whatsapp;email;site;source;lien_source;message_whatsapp;message_email";
  const lignes = liste.map((p) => {
    const tels = p.telephones.map(indicatif);
    const site = p.emails.map((e) => e.split("@")[1]).find((d) => d && !/^(gmail|yahoo|hotmail|outlook|live|icloud|aol|ymail)\./i.test(d));
    return [
      p.entreprise, secteurDe(p), "", p.pays, tels[0] ?? "", tels.find(estMobileNum) ?? "", p.emails[0] ?? "", site ? `https://www.${site.replace(/^www\./, "")}` : "",
      `Smart Travel – offres d'emploi (${p.sources})`, p.lien, messageWhatsApp(p), `${objetEmail(p)}\n\n${messageWhatsApp(p)}`,
    ].map((v) => champ(String(v ?? ""))).join(";");
  });
  return `﻿${[tete, ...lignes].join("\r\n")}`;
}

export const lienEmail = (p: ProspectEmploi) =>
  `mailto:${p.emails.join(",")}?subject=${encodeURIComponent(objetEmail(p))}&body=${encodeURIComponent(messageWhatsApp(p))}`;

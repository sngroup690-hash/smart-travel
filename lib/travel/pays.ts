// Pays de départ, destinations, projets : les listes du questionnaire.
// Les destinations affichées viennent de la base (table tv_destinations) ;
// la liste ci-dessous sert de secours hors connexion et donne les noms.

import type { Diplome, Projet, Situation } from "./types";

export type PaysDepart = { code: string; nom: string; devise: string; villes: string[] };

export const PAYS_DEPART: PaysDepart[] = [
  { code: "CM", nom: "Cameroun", devise: "XAF", villes: ["Douala", "Yaoundé", "Bafoussam", "Bamenda", "Garoua", "Maroua", "Ngaoundéré", "Bertoua", "Buea", "Limbé", "Kribi", "Ebolowa", "Kumba", "Dschang"] },
  { code: "CI", nom: "Côte d'Ivoire", devise: "XOF", villes: ["Abidjan", "Bouaké", "Yamoussoukro", "San-Pédro", "Daloa", "Korhogo"] },
  { code: "SN", nom: "Sénégal", devise: "XOF", villes: ["Dakar", "Thiès", "Saint-Louis", "Touba", "Ziguinchor", "Kaolack"] },
  { code: "CD", nom: "RD Congo", devise: "CDF", villes: ["Kinshasa", "Lubumbashi", "Goma", "Bukavu", "Kisangani", "Mbuji-Mayi"] },
  { code: "BJ", nom: "Bénin", devise: "XOF", villes: ["Cotonou", "Porto-Novo", "Parakou", "Abomey-Calavi"] },
  { code: "TG", nom: "Togo", devise: "XOF", villes: ["Lomé", "Sokodé", "Kara", "Kpalimé"] },
  { code: "ML", nom: "Mali", devise: "XOF", villes: ["Bamako", "Sikasso", "Ségou", "Kayes", "Mopti"] },
  { code: "BF", nom: "Burkina Faso", devise: "XOF", villes: ["Ouagadougou", "Bobo-Dioulasso", "Koudougou"] },
  { code: "GN", nom: "Guinée", devise: "GNF", villes: ["Conakry", "Kankan", "Labé", "Nzérékoré"] },
  { code: "GA", nom: "Gabon", devise: "XAF", villes: ["Libreville", "Port-Gentil", "Franceville"] },
  { code: "CG", nom: "Congo", devise: "XAF", villes: ["Brazzaville", "Pointe-Noire", "Dolisie"] },
  { code: "TD", nom: "Tchad", devise: "XAF", villes: ["N'Djamena", "Moundou", "Sarh"] },
  { code: "NE", nom: "Niger", devise: "XOF", villes: ["Niamey", "Zinder", "Maradi"] },
  { code: "CF", nom: "Centrafrique", devise: "XAF", villes: ["Bangui", "Bimbo", "Berbérati"] },
];

/** Pays dont les démarches locales (adresses, prix des papiers) sont déjà vérifiées. */
export const DEPARTS_COMPLETS = ["CM"];

export type Destination = { code: string; nom: string; devise: string; ville: string; langue: string };

/** `ville` = grande ville d'arrivée, pour dessiner le trajet. `langue` = langue des démarches. */
export const DESTINATIONS: Destination[] = [
  { code: "CA", nom: "Canada", devise: "CAD", ville: "Montréal", langue: "Français ou anglais" },
  { code: "DE", nom: "Allemagne", devise: "EUR", ville: "Francfort", langue: "Allemand" },
  { code: "FR", nom: "France", devise: "EUR", ville: "Paris", langue: "Français" },
  { code: "BE", nom: "Belgique", devise: "EUR", ville: "Bruxelles", langue: "Français" },
  { code: "LU", nom: "Luxembourg", devise: "EUR", ville: "Luxembourg", langue: "Français" },
  { code: "IT", nom: "Italie", devise: "EUR", ville: "Rome", langue: "Italien" },
  { code: "GB", nom: "Royaume-Uni", devise: "GBP", ville: "Londres", langue: "Anglais" },
  { code: "AU", nom: "Australie", devise: "AUD", ville: "Sydney", langue: "Anglais" },
  { code: "TR", nom: "Turquie", devise: "TRY", ville: "Istanbul", langue: "Turc" },
  { code: "CN", nom: "Chine", devise: "CNY", ville: "Guangzhou", langue: "Mandarin" },
  { code: "PT", nom: "Portugal", devise: "EUR", ville: "Lisbonne", langue: "Portugais" },
  { code: "ES", nom: "Espagne", devise: "EUR", ville: "Madrid", langue: "Espagnol" },
  { code: "CH", nom: "Suisse", devise: "CHF", ville: "Genève", langue: "Français, allemand ou italien" },
  { code: "NL", nom: "Pays-Bas", devise: "EUR", ville: "Amsterdam", langue: "Néerlandais ou anglais" },
  { code: "PL", nom: "Pologne", devise: "PLN", ville: "Varsovie", langue: "Polonais ou anglais" },
  { code: "IE", nom: "Irlande", devise: "EUR", ville: "Dublin", langue: "Anglais" },
  { code: "RU", nom: "Russie", devise: "RUB", ville: "Moscou", langue: "Russe" },
  { code: "MA", nom: "Maroc", devise: "MAD", ville: "Casablanca", langue: "Français ou arabe" },
  { code: "AE", nom: "Émirats arabes unis", devise: "AED", ville: "Dubaï", langue: "Anglais ou arabe" },
  { code: "JP", nom: "Japon", devise: "JPY", ville: "Tokyo", langue: "Japonais" },
];

export const PROJETS: { code: Projet; nom: string; detail: string }[] = [
  { code: "ETUDES", nom: "Études", detail: "Université, grande école, bourse" },
  { code: "TRAVAIL", nom: "Travail", detail: "Emploi qualifié, formation en alternance, saisonnier" },
  { code: "LANGUE", nom: "Séjour linguistique", detail: "Apprendre la langue sur place" },
  { code: "TOURISME", nom: "Tourisme ou affaires", detail: "Visite, famille, salon, achats" },
];

export const DIPLOMES: { code: Diplome; nom: string }[] = [
  { code: "AUCUN", nom: "Pas de diplôme" },
  { code: "BEPC", nom: "BEPC" },
  { code: "BAC", nom: "Baccalauréat" },
  { code: "CERTIFICAT_PRO", nom: "Certificat professionnel" },
  { code: "BTS", nom: "BTS" },
  { code: "LICENCE", nom: "Licence" },
  { code: "MASTER", nom: "Master" },
  { code: "DOCTORAT", nom: "Doctorat" },
];

export const SITUATIONS: { code: Situation; nom: string }[] = [
  { code: "CELIBATAIRE", nom: "Célibataire" },
  { code: "MARIE", nom: "Marié(e)" },
  { code: "AUTRE", nom: "Autre" },
];

export const LANGUES = ["Français", "Anglais", "Allemand", "Italien", "Espagnol", "Portugais", "Néerlandais", "Polonais", "Russe", "Japonais", "Turc", "Mandarin", "Arabe"];

export const DOMAINES = [
  "Santé",
  "Informatique",
  "Ingénierie et technique",
  "Bâtiment et travaux",
  "Commerce et gestion",
  "Enseignement",
  "Droit",
  "Agriculture",
  "Hôtellerie et restauration",
  "Transport et logistique",
  "Arts et communication",
  "Autre",
];

export function paysDepart(code: string | null | undefined): PaysDepart | undefined {
  return PAYS_DEPART.find((p) => p.code === code);
}

export function destination(code: string | null | undefined): Destination | undefined {
  return DESTINATIONS.find((d) => d.code === code);
}

export function nomProjet(code: Projet | null | undefined): string {
  return PROJETS.find((p) => p.code === code)?.nom ?? "";
}

/** Drapeau fabriqué à partir du code du pays (deux lettres). */
export function drapeau(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...Array.from(code).map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

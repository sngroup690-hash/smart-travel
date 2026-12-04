// Guides pratiques PDF vendus sur Chariow (Smart Life).
// Ces données alimentent la vitrine /guides de Smart Travel.

export interface GuideEbook {
  slug: string;
  titre: string;
  sousTitre: string;
  description: string;
  prix: number;
  prixBarre?: number;
  pays: string[];
  drapeaux: string[];
  image: string;
  lienAchat: string;
  enAvant?: boolean;
  badge?: string;
}

const CDN = "https://images.chariowcdn.com/cdn-cgi/image/width=600,quality=85,format=auto";
const ASSETS = "https://assets.chariowcdn.com/assets/store_ndcvbf9ndd82";
const BOUTIQUE = "https://smartlife.mychariow.shop";

export const GUIDES: GuideEbook[] = [
  {
    slug: "guide-complet-120-pays",
    titre: "Guide Complet Voyage et Immigration",
    sousTitre: "120 pays couverts",
    description:
      "Le guide le plus complet : 120 pays avec les démarches de visa, les conditions d'immigration, le coût de la vie, les opportunités d'emploi et d'études. Tout ce qu'il faut savoir avant de partir, dans un seul document.",
    prix: 2490,
    pays: ["Monde entier"],
    drapeaux: ["🌍"],
    image: `${CDN}/${ASSETS}/u5xs0mUKQJ8OSRKvTSVEmgpLDj9aYyGw7KT4Gcf5.png`,
    lienAchat: `${BOUTIQUE}/prd_kkrbu0`,
    enAvant: true,
    badge: "Le plus complet",
  },
  {
    slug: "immigration-facile-3-pays",
    titre: "Immigration Facile : 3 Pays",
    sousTitre: "Australie, Canada et Luxembourg",
    description:
      "Les 3 destinations les plus accessibles pour l'immigration depuis l'Afrique. Chaque pays détaillé étape par étape : visa, documents, budget, délais et pièges à éviter. Un pack pour ceux qui hésitent encore sur la destination.",
    prix: 3265,
    pays: ["Australie", "Canada", "Luxembourg"],
    drapeaux: ["🇦🇺", "🇨🇦", "🇱🇺"],
    image: `${CDN}/${ASSETS}/u5xs0mUKQJ8OSRKvTSVEmgpLDj9aYyGw7KT4Gcf5.png`,
    lienAchat: `${BOUTIQUE}`,
    badge: "Pack 3 pays",
  },
  {
    slug: "luxembourg-immigration",
    titre: "Luxembourg : Immigration sans agence",
    sousTitre: "Faites tout vous-même",
    description:
      "Comment immigrer au Luxembourg sans passer par une agence. Les démarches de visa, le permis de travail, la recherche de logement, le coût de la vie réel et les erreurs que font 90 % des candidats. Guide pas à pas avec les liens officiels.",
    prix: 1890,
    pays: ["Luxembourg"],
    drapeaux: ["🇱🇺"],
    image: `${CDN}/${ASSETS}/7kcCzEUQCkrxr0opXUe2tz3n8B5JHVfwHOAEy5Sj.png`,
    lienAchat: `${BOUTIQUE}/prd_lhimw7`,
  },
  {
    slug: "allemagne-immigration",
    titre: "Allemagne : Immigration sans agence",
    sousTitre: "Visa, formation et emploi",
    description:
      "L'Allemagne recrute activement : visa de recherche d'emploi, carte bleue européenne, Ausbildung (formation payée), reconnaissance des diplômes. Ce guide couvre toutes les voies légales, les vrais montants et les pièges courants.",
    prix: 3021,
    pays: ["Allemagne"],
    drapeaux: ["🇩🇪"],
    image: `${CDN}/${ASSETS}/7kcCzEUQCkrxr0opXUe2tz3n8B5JHVfwHOAEy5Sj.png`,
    lienAchat: `${BOUTIQUE}/prd_rf8uow`,
  },
  {
    slug: "australie-immigration",
    titre: "Australie : Immigration sans agence",
    sousTitre: "WHV, visa étudiant et résidence",
    description:
      "Working Holiday Visa, visa étudiant, skilled visa : chaque chemin vers l'Australie détaillé avec les conditions réelles, les coûts, les délais et les astuces pour maximiser vos chances. Sans agence, sans intermédiaire.",
    prix: 1890,
    pays: ["Australie"],
    drapeaux: ["🇦🇺"],
    image: `${CDN}/${ASSETS}/7kcCzEUQCkrxr0opXUe2tz3n8B5JHVfwHOAEy5Sj.png`,
    lienAchat: `${BOUTIQUE}`,
  },
  {
    slug: "canada-bourse",
    titre: "Étudier au Canada avec une Bourse",
    sousTitre: "Bourses et admissions",
    description:
      "Comment décrocher une bourse d'études pour le Canada : les programmes qui acceptent les Africains, les universités accessibles, les démarches de visa étudiant, le budget réel et les erreurs qui font perdre des mois.",
    prix: 2490,
    pays: ["Canada"],
    drapeaux: ["🇨🇦"],
    image: `${CDN}/${ASSETS}/u5xs0mUKQJ8OSRKvTSVEmgpLDj9aYyGw7KT4Gcf5.png`,
    lienAchat: `${BOUTIQUE}`,
  },
  {
    slug: "canada-immigration",
    titre: "Immigrer au Canada",
    sousTitre: "PDF complet",
    description:
      "Résidence permanente, entrée express, PVT, visa de travail : toutes les voies d'immigration vers le Canada expliquées pas à pas. Les points CRS, les programmes provinciaux, les documents et le vrai calendrier.",
    prix: 2070,
    pays: ["Canada"],
    drapeaux: ["🇨🇦"],
    image: `${CDN}/${ASSETS}/u5xs0mUKQJ8OSRKvTSVEmgpLDj9aYyGw7KT4Gcf5.png`,
    lienAchat: `${BOUTIQUE}`,
  },
];

export function trouverGuide(slug: string): GuideEbook | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function prixFormate(prix: number): string {
  return prix.toLocaleString("fr-FR") + " FCFA";
}

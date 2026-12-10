// Guides pratiques PDF — Smart TRAVEL Guide (vendus par la boutique Smart Life sur Chariow).
// Avis, nombre d'achats, fichiers et sommaires : relevés sur les pages Chariow le 04/12/2026.
// Un guide sans page Chariow publique n'affiche ni avis ni chiffres : rien n'est inventé.
// Photos : Wikimedia Commons (licences libres, auteurs dans `credit`).

export interface AvisClient {
  nom: string;
  quand: string;
  texte: string;
}

export interface FichierGuide {
  nom: string;
  taille: string;
  pages: number;
}

export interface GuideEbook {
  slug: string;
  titre: string;
  sousTitre: string;
  description: string;
  descriptionLongue: string;
  prix: number;
  prixBarre?: number;
  pays: string[];
  drapeaux: string[];
  image: string;
  couverture: { photos: string[]; haut: string; bas: string; accent: string; mention: string };
  credit: string;
  lienAchat: string;
  enAvant?: boolean;
  badge?: string;
  stats?: { note: number; avis: number; achats?: number };
  avis?: AvisClient[];
  fichiers?: FichierGuide[];
  accroche: string[];
  pourquoi: string[];
  imaginez?: string[];
  sommaireTitre: string;
  sommaire: string[];
  faq: { q: string; r: string }[];
}

const BOUTIQUE = "https://smartlife.mychariow.shop";
const P = "/guides/photos";

// Chiffres de la boutique Smart Life (bloc « À propos » de Chariow, 04/12/2026).
export const BOUTIQUE_STATS = { clients: 33260, avisPositifs: 82, avis: 248 };
export const WHATSAPP_SUPPORT = "237694176642";

const FICHIER_VISA_REUSSI: FichierGuide = { nom: "Visa Réussi 2026 — Guide complet", taille: "148 Ko", pages: 70 };
const FICHIER_CANDIDATER: FichierGuide = { nom: "Trouver, candidater, réussir depuis ton pays", taille: "24,3 Mo", pages: 60 };

export const GUIDES: GuideEbook[] = [
  {
    slug: "guide-complet-120-pays",
    titre: "Visa Réussi : le guide complet pour réussir votre voyage et votre immigration",
    sousTitre: "120 pays couverts",
    description:
      "Visa étudiant, touristique, de travail ou regroupement familial : les procédures claires de plus de 120 pays, étape par étape, sans agence.",
    descriptionLongue:
      "Visa Réussi vous montre, étape par étape, comment faire vous-même toutes vos démarches de voyage : de la demande de visa jusqu'à l'installation dans le pays de votre choix. Plus de 120 pays (Europe, Amérique, Asie, Moyen-Orient), chaque type de visa expliqué, le suivi de votre dossier en temps réel, les sites fiables pour trouver un travail ou une école, et les erreurs qui provoquent les refus.",
    prix: 2490,
    pays: ["Monde entier"],
    drapeaux: ["🌍"],
    image: `${P}/monde.jpg`,
    couverture: { photos: [`${P}/monde.jpg`], haut: "Visa réussi", bas: "120 pays", accent: "#3fe08e", mention: "Étudier, travailler, voyager : toutes les procédures pas à pas" },
    credit: "Photo : Salwa Farwaneh Dameh, CC0, Wikimedia Commons",
    lienAchat: `${BOUTIQUE}/prd_kkrbu0`,
    enAvant: true,
    badge: "Le plus complet",
    stats: { note: 38, avis: 8, achats: 379 },
    avis: [
      { nom: "Jennifer W.", quand: "Chariow", texte: "Je suis très satisfait des informations contenues à l'intérieur du guide, c'est vraiment exceptionnel le niveau de clarté." },
      { nom: "Idriss T.", quand: "Chariow", texte: "J'ai beaucoup hésité avant d'acheter ce guide mais le contenu est juste waouh. Juste un mot : MERCI 🤝" },
    ],
    fichiers: [
      { nom: "Guide pratique pour obtenir son visa et réussir son voyage", taille: "10,4 Mo", pages: 23 },
      FICHIER_VISA_REUSSI,
      { nom: "Étudier à l'étranger 2026-2027", taille: "3,7 Mo", pages: 60 },
      { nom: "Le guide complet de l'immigration au Portugal 2026-2027", taille: "39,4 Mo", pages: 60 },
      { nom: "PNP Canada 2026 sans lettre d'offre", taille: "33,7 Mo", pages: 60 },
    ],
    accroche: [
      "Vous rêvez de voyager, d'étudier ou de travailler à l'étranger, mais les démarches vous paraissent compliquées, coûteuses et risquées ?",
      "Bonne nouvelle : vous n'avez plus besoin de payer des agences ou de dépendre de promesses douteuses.",
      "Visa Réussi est le guide pratique et complet qui vous montre, étape par étape, comment réaliser vous-même toutes vos procédures de voyage, de la demande de visa à l'installation dans le pays de votre choix.",
    ],
    pourquoi: [
      "Des procédures claires pour plus de 120 pays : France, Belgique, Italie, Allemagne, Pologne, Luxembourg, États-Unis, Canada, Brésil, Chine, Japon, Émirats, Qatar…",
      "Visa étudiant : de l'inscription dans une école reconnue jusqu'à l'obtention du visa",
      "Visa touristique : voyager légalement, sans blocage à l'ambassade",
      "Visa de travail : décrocher un emploi et un visa légal et reconnu",
      "Regroupement familial : rejoindre un proche ou faire venir votre famille",
      "Le suivi de votre demande en temps réel, avec les sites officiels et les bons contacts",
      "Des modèles de CV et de lettres de motivation internationales",
    ],
    sommaireTitre: "Ce que vous trouverez dans ce guide",
    sommaire: [
      "Procédures claires pour plus de 120 pays (Europe, Amérique, Asie, Moyen-Orient)",
      "Chaque type de visa : étudiant, touristique, travail, regroupement familial",
      "Suivre sa demande de visa en temps réel : sites officiels, emails et formulaires pour contacter l'ambassade",
      "Trouver un travail ou une école : sites vérifiés, stratégies pour être embauché à distance, annuaire d'universités",
      "Repérer et éviter les faux recruteurs",
      "Préparer un dossier solide et réussir l'entretien à l'ambassade",
      "Trouver un logement sûr et abordable avant l'arrivée",
      "Les erreurs qui entraînent un refus de visa + check-list prête à l'emploi",
    ],
    faq: [
      { q: "Est-ce que je peux le lire sur mon téléphone ?", r: "Oui. Les fichiers sont des PDF : ils s'ouvrent sur téléphone, tablette et ordinateur." },
      { q: "Mon pays de destination est-il dedans ?", r: "Le guide couvre plus de 120 pays en Europe, en Amérique, en Asie et au Moyen-Orient. Il contient aussi des guides à part pour le Portugal et le Canada (PNP)." },
      { q: "Est-ce qu'il remplace une agence ?", r: "Il vous donne les étapes, les liens officiels et les modèles pour faire vos démarches vous-même, sans payer de frais d'agence." },
    ],
  },
  {
    slug: "immigration-facile-3-pays",
    titre: "Immigration facile : le pack Australie, Canada et Luxembourg",
    sousTitre: "Pack 3 pays",
    description:
      "Les 3 destinations les plus accessibles depuis l'Afrique, détaillées étape par étape dans un seul pack, avec un comparatif pour bien choisir.",
    descriptionLongue:
      "Ce pack réunit trois destinations très demandées par les Africains francophones : l'Australie, le Canada et le Luxembourg. Pour chaque pays : les voies d'entrée légales (travail, études, résidence), les documents, le budget à prévoir, les délais et les erreurs à éviter. Idéal si vous hésitez encore sur votre destination.",
    prix: 3265,
    pays: ["Australie", "Canada", "Luxembourg"],
    drapeaux: ["AU", "CA", "LU"],
    image: `${P}/australie.jpg`,
    couverture: {
      photos: [`${P}/australie.jpg`, `${P}/canada.jpg`, `${P}/luxembourg.jpg`],
      haut: "Immigrer dans",
      bas: "3 pays",
      accent: "#FFD400",
      mention: "Australie, Canada, Luxembourg : choisir et partir sans agence",
    },
    credit: "Photos : Benh LIEU SONG (CC BY-SA 4.0), Wladyslaw (CC BY 3.0), Pierre Blaché (CC0), Wikimedia Commons",
    lienAchat: BOUTIQUE,
    badge: "3 guides en 1",
    accroche: [
      "Vous voulez partir, mais vous ne savez pas encore où ?",
      "Australie, Canada ou Luxembourg : trois pays qui accueillent des candidats africains chaque année, avec des démarches très différentes.",
      "Ce pack vous donne les trois chemins côte à côte pour choisir la destination qui correspond à votre profil, puis avancer sans agence.",
    ],
    pourquoi: [
      "Trois guides réunis, pour moins cher que séparément",
      "Les voies d'entrée légales de chaque pays expliquées en français simple",
      "Les documents à préparer et le budget à prévoir pour chaque destination",
      "Les délais de traitement et les erreurs qui font perdre des mois",
      "Les liens directs vers les sites officiels d'immigration",
    ],
    sommaireTitre: "Ce que vous trouverez dans ce pack",
    sommaire: [
      "Australie : visa de travail, visa étudiant, chemins vers la résidence",
      "Canada : Entrée express, programmes des provinces, études",
      "Luxembourg : visa salarié, permis de travail, installation",
      "Comparatif des 3 pays : langue, coût de la vie, facilité d'intégration",
      "Budget réel : visa, billet, premiers mois",
      "Les erreurs les plus fréquentes à éviter",
    ],
    faq: [
      { q: "Je ne parle pas anglais, c'est un problème ?", r: "Le Luxembourg fonctionne largement en français, et le Québec aussi pour le Canada. Pour l'Australie, l'anglais est demandé : le guide indique à quel niveau." },
      { q: "C'est mieux que d'acheter les guides un par un ?", r: "Oui, si vous hésitez entre plusieurs pays : vous avez les trois pour un seul prix." },
    ],
  },
  {
    slug: "luxembourg-immigration",
    titre: "Immigrer au Luxembourg sans frais d'agence",
    sousTitre: "Faites tout vous-même",
    description:
      "Le guide complet pour vivre et travailler au Luxembourg sans payer d'agence : démarches, permis de travail, logement, budget et pièges à éviter.",
    descriptionLongue:
      "Le Luxembourg a l'un des salaires minimums les plus élevés d'Europe et le français y est une langue officielle. Ce guide vous accompagne dans chaque démarche, sans frais d'agence : les étapes essentielles, les pièges courants, les liens et contacts indispensables, et la façon de bâtir votre nouvelle vie en respectant votre budget. Pour les jeunes professionnels, les familles et les étudiants.",
    prix: 1890,
    pays: ["Luxembourg"],
    drapeaux: ["LU"],
    image: `${P}/luxembourg.jpg`,
    couverture: { photos: [`${P}/luxembourg.jpg`], haut: "Immigrer au", bas: "Luxembourg", accent: "#5ac8fa", mention: "Sans frais d'agence : toutes les démarches, mises à jour 2026" },
    credit: "Photos : Pierre Blaché (CC0), Pudelek, Nikilux (CC BY-SA 3.0), Palauenc05, Dietmar Rabich (CC BY-SA 4.0), amanderson2 (CC BY 2.0), Wikimedia Commons",
    lienAchat: `${BOUTIQUE}/prd_lhimw7`,
    stats: { note: 90, avis: 48 },
    avis: [
      { nom: "Emmanuel T.", quand: "il y a 3 mois", texte: "Ce fut l'un des meilleurs documents que j'ai achetés en ligne. Clair, simple et facile à comprendre. Bravo" },
      { nom: "Victor K.", quand: "il y a 3 mois", texte: "Super, les documents sont très détaillés et explicites. Je pense que j'aurai bientôt réponse à toutes mes questions." },
      { nom: "Armel Dermas D.", quand: "Chariow", texte: "Très explicite et facile à lire. Je trouve le rapport qualité-prix très intéressant, c'est moins que le prix de deux bières 🍻" },
      { nom: "Jacques Philippe F.", quand: "il y a 3 mois", texte: "Très bon guide. Merci beaucoup 🙏" },
      { nom: "DIMITRI M.", quand: "Chariow", texte: "Je trouve ce livre très explicite et enrichissant. Merci" },
      { nom: "Gustave Ridanovic B.", quand: "Chariow", texte: "Pratique et bien détaillé. Merci" },
      { nom: "Mileine M.", quand: "Chariow", texte: "Bonjour, ce document est très intéressant, merci de le mettre à la disposition du grand public 🙏" },
    ],
    fichiers: [
      FICHIER_VISA_REUSSI,
      { nom: "Sans agence au Luxembourg", taille: "3,5 Mo", pages: 60 },
      { nom: "Mise à jour 2026 — Luxembourg", taille: "2,9 Mo", pages: 35 },
      FICHIER_CANDIDATER,
    ],
    accroche: [
      "Vous rêvez de vivre et travailler au Luxembourg, mais vous pensez que l'immigration est forcément coûteuse et compliquée ?",
      "Ce guide est conçu pour vous faire avancer dans toutes les démarches, sans frais d'agence.",
      "Évitez les erreurs coûteuses et construisez votre nouvelle vie au Luxembourg en respectant votre budget.",
    ],
    pourquoi: [
      "Des conseils pratiques : les étapes essentielles, dans l'ordre, et les pièges courants",
      "Des ressources utiles : les liens et contacts indispensables pour votre installation",
      "Des stratégies économiques : profiter des opportunités qu'offre le Luxembourg",
      "La mise à jour 2026 des règles et des démarches",
      "Un guide pour trouver un emploi et candidater depuis votre pays",
    ],
    sommaireTitre: "Ce que vous trouverez dans ce guide",
    sommaire: [
      "Les types de visa : salarié, indépendant, études, famille",
      "Le permis de travail : conditions et secteurs qui recrutent",
      "Trouver un emploi et candidater depuis votre pays",
      "Le logement : où chercher et quels pièges éviter",
      "Le coût de la vie réel : loyer, courses, transports, assurance",
      "Les liens officiels du gouvernement luxembourgeois",
      "Mise à jour 2026 des démarches",
    ],
    faq: [
      { q: "Le Luxembourg est-il francophone ?", r: "Oui, le français est l'une des trois langues officielles, avec l'allemand et le luxembourgeois. Beaucoup d'entreprises et d'administrations travaillent en français." },
      { q: "Faut-il un diplôme ?", r: "Pas forcément : le guide présente les voies ouvertes aux différents profils, y compris les métiers techniques." },
      { q: "Combien de fichiers vais-je recevoir ?", r: "4 fichiers PDF : le guide Luxembourg, sa mise à jour 2026, le guide Visa Réussi et le guide pour trouver un emploi depuis votre pays." },
    ],
  },
  {
    slug: "allemagne-immigration",
    titre: "Allemagne : le guide pour préparer son dossier d'immigration soi-même, sans agence",
    sousTitre: "Visa, formation et emploi",
    description:
      "Les étapes exactes pour immigrer en Allemagne, expliquées en français simple : quelle procédure choisir, CV allemand, documents, visa, budget, installation.",
    descriptionLongue:
      "Vous rêvez de vivre, travailler et réussir en Allemagne, mais vous tombez sans cesse sur des agences trop chères, des informations compliquées et parfois de vraies arnaques ? Ce guide vous donne toutes les clés pour monter votre dossier vous-même, sans intermédiaire et sans vous ruiner, et vous montre qu'un test de langue n'est pas toujours obligatoire.",
    prix: 3021,
    pays: ["Allemagne"],
    drapeaux: ["DE"],
    image: `${P}/allemagne.jpg`,
    couverture: { photos: [`${P}/allemagne.jpg`], haut: "Immigrer en", bas: "Allemagne", accent: "#FFD400", mention: "Sans agence, et souvent sans test de langue" },
    credit: "Photo : Leonhard Lenz, CC0, Wikimedia Commons",
    lienAchat: `${BOUTIQUE}/prd_rf8uow`,
    stats: { note: 100, avis: 7, achats: 306 },
    avis: [
      { nom: "Klein Ralph M.", quand: "il y a 6 mois", texte: "Je suis très heureux d'avoir connu un tel ouvrage. Beaucoup d'ignorance, beaucoup de pertes en temps comme en argent. Un grand merci à l'équipe de rédaction, j'ai été parfaitement éclairé. Merci" },
      { nom: "Luciene O.", quand: "il y a 7 mois", texte: "Très satisfait du contenu du guide. Merci beaucoup." },
      { nom: "Justin D.", quand: "il y a 6 mois", texte: "C'est très édifiant." },
      { nom: "Aristide A.", quand: "il y a 5 mois", texte: "J'avoue que je ne faisais pas confiance à la pub, mais je me suis lancé pour voir le résultat et au final j'ai été très ému de la spontanéité et de la promptitude dans le traitement de l'achat du livre. Merci pour la confiance." },
      { nom: "Yawovi A.", quand: "il y a 5 mois", texte: "Je suis satisfait. Merci, tous les détails y sont." },
      { nom: "Giselle N.", quand: "il y a 6 mois", texte: "Satisfaite." },
    ],
    fichiers: [
      FICHIER_VISA_REUSSI,
      { nom: "Voyager en Allemagne sans agence d'immigration", taille: "10 Mo", pages: 60 },
      FICHIER_CANDIDATER,
    ],
    accroche: [
      "Et si votre avenir en Allemagne commençait aujourd'hui, depuis votre téléphone ?",
      "Vous rêvez de vivre, travailler et réussir en Allemagne… mais chaque fois que vous essayez de comprendre la procédure, vous tombez sur des agences trop chères, des informations compliquées, des promesses floues, et parfois de vraies arnaques.",
      "Avec ce guide, vous avez enfin toutes les clés pour monter votre dossier vous-même : sans intermédiaire, sans stress, sans vous ruiner, et pas forcément avec un test de langue.",
    ],
    pourquoi: [
      "Les étapes exactes pour immigrer en Allemagne, expliquées en français simple",
      "La procédure à choisir selon votre profil, pour ne pas perdre de temps",
      "Des centaines de milliers de francs économisés en évitant agences et faux intermédiaires",
      "Vous avancez depuis votre téléphone, à votre rythme, avec un plan clair",
      "Un test de langue n'est pas toujours obligatoire, contrairement à ce que beaucoup croient",
      "Des conseils, ressources, modèles et astuces pour rendre votre dossier plus solide",
      "Vous gardez le contrôle de votre avenir au lieu de le confier à des inconnus",
    ],
    imaginez: [
      "Vous êtes assis dans votre chambre, téléphone en main.",
      "Pendant que d'autres repoussent leur rêve par peur ou par manque d'informations, vous, vous avancez enfin.",
      "Vous comprenez les démarches. Vous savez quoi préparer. Vous savez quoi éviter.",
      "Votre projet Allemagne peut commencer maintenant.",
    ],
    sommaireTitre: "Le sommaire : 20 chapitres",
    sommaire: [
      "Comprendre pourquoi l'Allemagne attire autant de candidats",
      "Les différentes voies pour immigrer légalement en Allemagne",
      "Les profils les plus recherchés sur le marché allemand",
      "Comment savoir quelle procédure est adaptée à votre situation",
      "Ce qu'il faut vraiment savoir sur la langue allemande",
      "Dans quels cas un test de langue n'est pas toujours obligatoire",
      "Comment chercher un emploi en Allemagne depuis l'Afrique",
      "Les meilleurs sites pour trouver des offres fiables",
      "Comment préparer un CV allemand convaincant",
      "Comment rédiger une lettre de motivation efficace",
      "Les documents indispensables à préparer",
      "Comment éviter les erreurs qui provoquent des refus",
      "Diplômes, équivalence et reconnaissance : ce qu'il faut comprendre",
      "Comment obtenir un contrat ou une opportunité réelle",
      "Les types de visa les plus utiles selon votre profil",
      "Budget, frais et préparation financière",
      "Dépôt du dossier, rendez-vous, biométrie et suivi",
      "Préparer son arrivée et son installation en Allemagne",
      "Conseils pratiques, ressources utiles et liens importants",
      "Conclusion + checklist complète pour passer à l'action",
    ],
    faq: [
      { q: "Faut-il parler allemand ?", r: "Pas toujours tout de suite : le chapitre 6 explique dans quels cas un test de langue n'est pas obligatoire, et le chapitre 5 ce qu'il faut vraiment savoir sur la langue." },
      { q: "Je n'ai pas de diplôme universitaire, c'est possible ?", r: "Le guide présente les différentes voies légales et les profils recherchés, pour trouver celle qui correspond à votre situation." },
      { q: "Combien de fichiers vais-je recevoir ?", r: "3 fichiers PDF : le guide Allemagne, le guide Visa Réussi et le guide pour trouver un emploi et candidater depuis votre pays." },
    ],
  },
  {
    slug: "australie-immigration",
    titre: "Immigrer en Australie sans agence",
    sousTitre: "Travail, études et résidence",
    description:
      "Visa de travail, visa étudiant, chemins vers la résidence : chaque voie vers l'Australie détaillée avec les conditions, les coûts et les délais.",
    descriptionLongue:
      "L'Australie offre un marché de l'emploi dynamique, des salaires élevés et une grande qualité de vie. Ce guide détaille les voies d'immigration : visas de travail qualifié et système de points, visa étudiant (avec le droit de travailler pendant les études), chemins vers la résidence permanente. Pour chaque visa : conditions, documents, frais officiels, délais et conseils pour maximiser vos chances.",
    prix: 1890,
    pays: ["Australie"],
    drapeaux: ["AU"],
    image: `${P}/australie.jpg`,
    couverture: { photos: [`${P}/australie.jpg`], haut: "Immigrer en", bas: "Australie", accent: "#F4A261", mention: "Travail, études, résidence : chaque visa pas à pas" },
    credit: "Photo : Benh LIEU SONG, CC BY-SA 4.0, Wikimedia Commons",
    lienAchat: BOUTIQUE,
    accroche: [
      "L'Australie vous fait rêver, mais les visas vous paraissent impossibles à comprendre ?",
      "Système de points, visas qualifiés, visa étudiant : sans explication claire, on se perd vite, et beaucoup finissent par payer une agence.",
      "Ce guide vous montre chaque chemin, avec les vraies conditions, pour faire votre dossier vous-même.",
    ],
    pourquoi: [
      "Chaque type de visa expliqué en français simple",
      "Le système de points australien, et comment augmenter votre score",
      "Le visa étudiant et le droit de travailler pendant les études",
      "Les frais officiels et le budget réel à prévoir",
      "Les villes où s'installer : coût de la vie, emploi, communautés africaines",
    ],
    sommaireTitre: "Ce que vous trouverez dans ce guide",
    sommaire: [
      "Les visas de travail qualifié et le système de points",
      "Le visa étudiant avec autorisation de travail",
      "Les chemins vers la résidence permanente",
      "Frais officiels et budget réel",
      "Sydney, Melbourne, Perth, Brisbane : où s'installer",
      "Chercher un emploi : sites, secteurs, salaires",
      "Les communautés africaines et les réseaux d'entraide",
    ],
    faq: [
      { q: "Faut-il parler anglais ?", r: "Oui, l'Australie est anglophone et la plupart des visas demandent un test d'anglais. Le guide indique le niveau attendu pour chaque visa." },
      { q: "Est-ce que je peux rester définitivement ?", r: "Plusieurs chemins mènent à la résidence permanente : le guide les présente avec leurs conditions." },
    ],
  },
  {
    slug: "canada-bourse",
    titre: "Étudier au Canada avec une bourse",
    sousTitre: "Bourses et admissions",
    description:
      "Les bourses ouvertes aux Africains, les universités accessibles, le permis d'études et le budget réel pour étudier au Canada.",
    descriptionLongue:
      "Le Canada propose des bourses ouvertes aux étudiants africains, mais il faut savoir où les chercher et comment monter un dossier qui sort du lot. Ce guide présente les programmes de bourses, les universités accessibles, les démarches du permis d'études, le budget réel (logement, nourriture, transport, assurance) et le droit de travailler pendant les études.",
    prix: 2490,
    pays: ["Canada"],
    drapeaux: ["CA"],
    image: `${P}/canada-bourse.jpg`,
    couverture: { photos: [`${P}/canada-bourse.jpg`], haut: "Étudier au Canada", bas: "avec une bourse", accent: "#FFB347", mention: "Bourses, admission, permis d'études : le plan complet" },
    credit: "Photo : Nayuki, CC BY 2.0, Wikimedia Commons",
    lienAchat: BOUTIQUE,
    accroche: [
      "Étudier au Canada sans avoir des millions sur votre compte, c'est possible ?",
      "Oui, à condition de connaître les bonnes bourses, les bonnes universités et les bonnes dates. C'est là que la plupart des candidats perdent des mois.",
      "Ce guide vous donne le plan complet, de la recherche de bourse jusqu'au permis d'études.",
    ],
    pourquoi: [
      "Les programmes de bourses ouverts aux étudiants africains",
      "Les universités accessibles et leurs conditions d'admission",
      "Comment monter un dossier de candidature solide",
      "Le permis d'études pas à pas",
      "Le budget réel et le droit de travailler pendant les études",
    ],
    sommaireTitre: "Ce que vous trouverez dans ce guide",
    sommaire: [
      "Les bourses ouvertes aux Africains et ce qu'elles couvrent",
      "Choisir son université : critères, frais, admission",
      "Le dossier de candidature qui sort du lot",
      "Le permis d'études : documents et étapes",
      "Budget : logement, nourriture, transport, assurance",
      "Travailler pendant les études",
      "Calendrier des candidatures",
    ],
    faq: [
      { q: "Les bourses couvrent-elles tout ?", r: "Certaines couvrent les frais de scolarité et une partie de la vie sur place, d'autres sont partielles. Le guide précise ce que couvre chaque programme." },
      { q: "Faut-il d'excellentes notes ?", r: "Les notes comptent, mais certains programmes regardent aussi l'engagement, le leadership ou l'expérience. Le guide vous aide à viser ceux qui vous correspondent." },
    ],
  },
  {
    slug: "canada-immigration",
    titre: "Immigrer au Canada",
    sousTitre: "Toutes les voies d'immigration",
    description:
      "Entrée express, programmes des provinces, Québec, permis de travail : toutes les voies d'immigration vers le Canada expliquées pas à pas.",
    descriptionLongue:
      "Le Canada accueille chaque année de nombreux immigrants d'Afrique francophone. Ce guide présente toutes les voies : Entrée express et score CRS, programmes des provinces, programme du Québec (Arrima), permis de travail, regroupement familial. Pour chaque voie : conditions, documents, frais, délais, et les premiers pas après l'arrivée.",
    prix: 2070,
    pays: ["Canada"],
    drapeaux: ["CA"],
    image: `${P}/canada.jpg`,
    couverture: { photos: [`${P}/canada.jpg`], haut: "Immigrer au", bas: "Canada", accent: "#FF5A5F", mention: "Entrée express, provinces, Québec : toutes les voies" },
    credit: "Photo : Wladyslaw, CC BY 3.0, Wikimedia Commons",
    lienAchat: BOUTIQUE,
    accroche: [
      "Le Canada recrute, mais par où commencer ?",
      "Entrée express, score CRS, programmes des provinces, Arrima : sans plan clair, on tourne en rond pendant des mois.",
      "Ce guide met toutes les voies côte à côte pour que vous trouviez la vôtre et montiez votre dossier vous-même.",
    ],
    pourquoi: [
      "Toutes les voies d'immigration expliquées en français simple",
      "Le score CRS : le calculer et l'augmenter",
      "Les programmes des provinces et celui du Québec",
      "Les documents, les frais officiels et les délais",
      "Les premiers pas à l'arrivée : NAS, carte santé, logement, emploi",
    ],
    sommaireTitre: "Ce que vous trouverez dans ce guide",
    sommaire: [
      "Entrée express et système de points CRS",
      "Les programmes des provinces (PNP)",
      "Le programme du Québec (Arrima)",
      "Permis de travail et offre d'emploi",
      "Regroupement familial",
      "Premiers pas après l'arrivée",
      "Stratégies pour améliorer votre score",
    ],
    faq: [
      { q: "Quel score CRS faut-il ?", r: "Le score demandé change à chaque tirage. Le guide explique comment calculer le vôtre et l'améliorer." },
      { q: "Le Québec est-il différent ?", r: "Oui, il a son propre programme (Arrima), où le français est un vrai atout. Le guide couvre les deux systèmes." },
    ],
  },
];

export function trouverGuide(slug: string): GuideEbook | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function prixFormate(prix: number): string {
  return prix.toLocaleString("fr-FR") + " FCFA";
}

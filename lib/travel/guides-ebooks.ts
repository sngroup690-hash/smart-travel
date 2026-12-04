// Guides pratiques PDF — Smart TRAVEL Guide.
// Visuels locaux dans /public/guides/, descriptions détaillées.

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
  lienAchat: string;
  enAvant?: boolean;
  badge?: string;
  contenu: string[];
  faq: { q: string; r: string }[];
}

const BOUTIQUE = "https://smartlife.mychariow.shop";

export const GUIDES: GuideEbook[] = [
  {
    slug: "guide-complet-120-pays",
    titre: "Guide Complet Voyage et Immigration — 120 Pays",
    sousTitre: "120 pays couverts",
    description:
      "Le guide le plus complet : 120 pays avec les démarches de visa, les conditions d'immigration, le coût de la vie, les opportunités d'emploi et d'études.",
    descriptionLongue:
      "Ce guide de référence couvre 120 pays à travers le monde. Pour chaque destination, vous trouverez les types de visa disponibles, les conditions exactes d'entrée, les démarches administratives pas à pas, le coût de la vie réel (loyer, nourriture, transports), les opportunités d'emploi et de création d'entreprise, ainsi que les programmes d'études accessibles aux Africains. Les liens officiels de chaque ambassade et consulat sont inclus. Ce document est régulièrement mis à jour pour refléter les changements de politique migratoire. Que vous souhaitiez étudier, travailler ou vous installer durablement à l'étranger, ce guide vous donne une vue complète et fiable de toutes vos options, sans passer par une agence.",
    prix: 2490,
    pays: ["Monde entier"],
    drapeaux: ["🌍"],
    image: "/guides/guide-complet.jpg",
    lienAchat: `${BOUTIQUE}/prd_kkrbu0`,
    enAvant: true,
    badge: "Le plus complet",
    contenu: [
      "120 fiches pays détaillées (visa, entrée, séjour)",
      "Coût de la vie réel par pays (loyer, nourriture, transports)",
      "Opportunités d'emploi et secteurs qui recrutent",
      "Programmes d'études et bourses accessibles",
      "Liens officiels des ambassades et consulats",
      "Conseils pour éviter les arnaques d'agences",
      "Checklist des documents à préparer",
      "Comparatif des pays les plus accessibles depuis l'Afrique",
    ],
    faq: [
      { q: "Ce guide est-il à jour ?", r: "Oui, les informations sont régulièrement mises à jour pour refléter les dernières politiques migratoires de chaque pays." },
      { q: "Est-ce que je peux l'utiliser sur mon téléphone ?", r: "Absolument. Le PDF est optimisé pour être lu sur téléphone, tablette ou ordinateur." },
      { q: "Est-ce qu'il remplace une agence d'immigration ?", r: "Ce guide vous donne toutes les informations qu'une agence vous donnerait, mais sans les frais. Vous faites les démarches vous-même, en suivant les étapes." },
    ],
  },
  {
    slug: "immigration-facile-3-pays",
    titre: "Immigration Facile : Pack 3 Pays",
    sousTitre: "Australie, Canada et Luxembourg",
    description:
      "Les 3 destinations les plus accessibles pour l'immigration depuis l'Afrique. Chaque pays détaillé étape par étape.",
    descriptionLongue:
      "Ce pack réunit les 3 destinations les plus populaires et les plus accessibles pour immigrer depuis l'Afrique francophone : l'Australie, le Canada et le Luxembourg. Pour chaque pays, le guide détaille toutes les voies d'entrée légales (visa de travail, résidence, études), les documents requis, le budget réel à prévoir, les délais moyens de traitement, et les erreurs les plus fréquentes qui font perdre du temps et de l'argent. Vous trouverez aussi une comparaison directe entre les 3 pays (qualité de vie, facilité d'intégration, coût, langue) pour vous aider à choisir la destination qui correspond le mieux à votre profil. Idéal si vous hésitez encore sur votre destination.",
    prix: 3265,
    pays: ["Australie", "Canada", "Luxembourg"],
    drapeaux: ["🇦🇺", "🇨🇦", "🇱🇺"],
    image: "/guides/pack-3-pays.svg",
    lienAchat: `${BOUTIQUE}`,
    badge: "Pack 3 pays",
    contenu: [
      "3 guides complets réunis en un seul document",
      "Comparatif détaillé des 3 pays (coût, langue, qualité de vie)",
      "Toutes les voies d'entrée légales pour chaque pays",
      "Budget réel à prévoir (visa, billet, premiers mois)",
      "Délais moyens de traitement des dossiers",
      "Les 10 erreurs les plus fréquentes à éviter",
      "Liens directs vers les sites officiels d'immigration",
      "Conseils d'intégration et de recherche d'emploi",
    ],
    faq: [
      { q: "C'est mieux que d'acheter les 3 guides séparément ?", r: "Oui, le pack coûte moins cher que les 3 guides séparés, et vous avez en plus le comparatif entre les 3 pays pour vous aider à choisir." },
      { q: "Je ne parle pas anglais, c'est un problème ?", r: "Le Luxembourg est francophone. Pour l'Australie et le Canada, le guide indique les options même sans anglais courant, et les programmes qui incluent une formation en langue." },
    ],
  },
  {
    slug: "luxembourg-immigration",
    titre: "Luxembourg : Immigrer sans Agence",
    sousTitre: "Faites tout vous-même",
    description:
      "Comment immigrer au Luxembourg sans passer par une agence. Démarches de visa, permis de travail, logement et coût de la vie réel.",
    descriptionLongue:
      "Le Luxembourg est l'un des pays les plus riches d'Europe, avec des salaires parmi les plus élevés du continent et une forte communauté francophone. Ce guide vous montre exactement comment y immigrer sans passer par une agence : les types de visa disponibles (salarié, indépendant, regroupement familial, études), les documents à fournir pour chaque démarche, le permis de travail, la recherche de logement (et les pièges à éviter dans un marché immobilier très tendu), le coût de la vie réel (loyer, courses, transports, assurance), et les secteurs qui recrutent activement des étrangers. Les liens officiels du gouvernement luxembourgeois et du service d'immigration sont inclus. Chaque étape est détaillée dans l'ordre, avec les délais réels constatés.",
    prix: 1890,
    pays: ["Luxembourg"],
    drapeaux: ["🇱🇺"],
    image: "/guides/luxembourg.jpg",
    lienAchat: `${BOUTIQUE}/prd_lhimw7`,
    contenu: [
      "Types de visa détaillés (salarié, indépendant, études, famille)",
      "Procédure pas à pas avec les délais réels",
      "Permis de travail : conditions et secteurs qui recrutent",
      "Recherche de logement et pièges du marché immobilier",
      "Coût de la vie réel (loyer, courses, transports, assurance)",
      "Avantages fiscaux et salaire minimum (le plus élevé d'Europe)",
      "Liens officiels du gouvernement et du service d'immigration",
      "Les erreurs que font 90 % des candidats",
    ],
    faq: [
      { q: "Le Luxembourg est-il francophone ?", r: "Oui, le français est l'une des 3 langues officielles. La majorité des entreprises et administrations fonctionnent en français." },
      { q: "Faut-il un niveau d'études élevé ?", r: "Pas forcément. Le guide détaille les voies accessibles à tous les profils, y compris les métiers manuels et techniques très recherchés." },
      { q: "Combien coûte la vie au Luxembourg ?", r: "Le guide donne les vrais montants : loyer, courses, transports. C'est cher, mais les salaires sont très élevés (salaire minimum ~2 500 € net)." },
    ],
  },
  {
    slug: "allemagne-immigration",
    titre: "Allemagne : Immigrer sans Agence",
    sousTitre: "Visa, formation et emploi",
    description:
      "L'Allemagne recrute activement. Visa de recherche d'emploi, carte bleue européenne, Ausbildung. Toutes les voies légales détaillées.",
    descriptionLongue:
      "L'Allemagne est le pays d'Europe qui recrute le plus activement à l'international. Ce guide couvre toutes les voies d'immigration légales : le visa de recherche d'emploi (qui permet de venir chercher un travail sur place pendant 6 mois), la carte bleue européenne (pour les diplômés), l'Ausbildung (formation professionnelle rémunérée — un chemin unique en Europe), la reconnaissance des diplômes étrangers, le visa indépendant et le regroupement familial. Pour chaque voie, vous trouverez les conditions exactes, les documents à fournir, le budget à prévoir, les délais réels et les pièges courants. Le guide inclut aussi les secteurs qui recrutent le plus (santé, informatique, ingénierie, artisanat), les villes les plus accessibles, et les premiers pas après l'arrivée (inscription, assurance, logement, compte bancaire).",
    prix: 3021,
    pays: ["Allemagne"],
    drapeaux: ["🇩🇪"],
    image: "/guides/allemagne.jpg",
    lienAchat: `${BOUTIQUE}/prd_rf8uow`,
    contenu: [
      "Visa de recherche d'emploi (6 mois sur place)",
      "Carte bleue européenne pour les diplômés",
      "Ausbildung : formation professionnelle rémunérée",
      "Reconnaissance des diplômes étrangers",
      "Secteurs qui recrutent (santé, IT, ingénierie, artisanat)",
      "Budget réel et coût de la vie par ville",
      "Premiers pas après l'arrivée (inscription, assurance, logement)",
      "Liens officiels et formulaires de demande",
    ],
    faq: [
      { q: "Faut-il parler allemand ?", r: "Pour l'Ausbildung et certains emplois, oui (niveau B1 minimum). Mais la carte bleue européenne et le secteur IT acceptent souvent l'anglais. Le guide précise le niveau requis pour chaque voie." },
      { q: "Qu'est-ce que l'Ausbildung exactement ?", r: "C'est une formation professionnelle de 2-3 ans, rémunérée (~800-1 200 €/mois), qui mène directement à un emploi et un titre de séjour. C'est la voie la plus accessible pour ceux qui n'ont pas de diplôme universitaire." },
      { q: "L'Allemagne accepte-t-elle les Africains ?", r: "Oui, l'Allemagne a officiellement ouvert ses portes à l'immigration qualifiée pour compenser sa pénurie de main-d'œuvre. Le guide vous montre comment en profiter." },
    ],
  },
  {
    slug: "australie-immigration",
    titre: "Australie : Immigrer sans Agence",
    sousTitre: "WHV, visa étudiant et résidence",
    description:
      "Working Holiday Visa, visa étudiant, skilled visa : chaque chemin vers l'Australie détaillé avec les conditions réelles.",
    descriptionLongue:
      "L'Australie est l'une des destinations les plus prisées au monde, avec un marché de l'emploi dynamique, des salaires élevés et une qualité de vie exceptionnelle. Ce guide couvre en détail chaque voie d'immigration : le Working Holiday Visa (WHV, 1 an renouvelable, pour les 18-35 ans), le visa étudiant (avec possibilité de travailler 48h par quinzaine), les visas de travail qualifié (skilled visa, avec le système de points), et le chemin vers la résidence permanente. Pour chaque visa, vous trouverez les conditions d'éligibilité exactes, les documents nécessaires, les frais officiels, les délais de traitement réels, et les stratégies pour maximiser vos chances. Le guide inclut aussi des informations pratiques : les villes les plus accessibles (Sydney, Melbourne, Perth, Brisbane), le coût de la vie, la recherche d'emploi et de logement, et les communautés africaines sur place.",
    prix: 1890,
    pays: ["Australie"],
    drapeaux: ["🇦🇺"],
    image: "/guides/australie.svg",
    lienAchat: `${BOUTIQUE}`,
    contenu: [
      "Working Holiday Visa (WHV) : conditions et renouvellement",
      "Visa étudiant avec autorisation de travail",
      "Skilled visa et système de points australien",
      "Chemin vers la résidence permanente",
      "Frais officiels et budget réel à prévoir",
      "Meilleures villes pour s'installer (coût, emploi, communauté)",
      "Recherche d'emploi : sites, secteurs, salaires moyens",
      "Communautés africaines et réseaux d'entraide",
    ],
    faq: [
      { q: "Le WHV est-il ouvert aux Africains ?", r: "Le WHV est disponible pour certaines nationalités. Le guide liste les pays éligibles et les alternatives si votre pays n'y figure pas." },
      { q: "Combien faut-il d'argent pour partir ?", r: "Le guide détaille le budget exact : frais de visa, billet, preuve de fonds, premiers mois. Comptez environ 3 000-5 000 € selon le visa." },
      { q: "Est-ce que je peux rester définitivement ?", r: "Oui, plusieurs chemins mènent à la résidence permanente. Le guide les détaille tous, avec les délais et les conditions." },
    ],
  },
  {
    slug: "canada-bourse",
    titre: "Étudier au Canada avec une Bourse",
    sousTitre: "Bourses et admissions",
    description:
      "Comment décrocher une bourse d'études pour le Canada. Programmes, universités accessibles, visa étudiant et budget réel.",
    descriptionLongue:
      "Le Canada offre certaines des meilleures bourses au monde pour les étudiants africains. Ce guide vous montre exactement comment les obtenir : les programmes de bourses qui acceptent les Africains (bourses du gouvernement canadien, bourses universitaires, bourses d'organismes), les universités les plus accessibles (critères d'admission, taux d'acceptation, frais de scolarité), les démarches de visa étudiant pas à pas, le budget réel à prévoir (logement, nourriture, transports, assurance), et les possibilités de travailler pendant les études (20h/semaine pendant les cours, temps plein pendant les vacances). Le guide couvre aussi les erreurs qui font perdre des mois de préparation et les stratégies pour monter un dossier solide qui sort du lot. Inclut un calendrier type des candidatures (les dates limites varient selon les universités).",
    prix: 2490,
    pays: ["Canada"],
    drapeaux: ["🇨🇦"],
    image: "/guides/canada-bourse.svg",
    lienAchat: `${BOUTIQUE}`,
    contenu: [
      "Programmes de bourses ouverts aux Africains",
      "Universités accessibles (critères, taux d'acceptation, frais)",
      "Comment monter un dossier de candidature solide",
      "Visa étudiant : démarches pas à pas",
      "Budget réel (logement, nourriture, transports, assurance)",
      "Travailler pendant les études (droits et conditions)",
      "Calendrier des candidatures et dates limites",
      "Les erreurs qui font perdre des mois",
    ],
    faq: [
      { q: "Les bourses couvrent-elles tous les frais ?", r: "Certaines bourses sont complètes (frais de scolarité + logement + allocation). D'autres sont partielles. Le guide détaille chaque programme et ce qu'il couvre." },
      { q: "Faut-il un excellent dossier scolaire ?", r: "Pas toujours. Certains programmes valorisent l'engagement communautaire, le leadership ou l'expérience professionnelle. Le guide vous aide à identifier les programmes qui correspondent à votre profil." },
      { q: "Combien de temps prend la procédure ?", r: "En général 6 à 12 mois entre la candidature et l'arrivée au Canada. Le guide inclut un calendrier détaillé pour ne rater aucune date limite." },
    ],
  },
  {
    slug: "canada-immigration",
    titre: "Immigrer au Canada",
    sousTitre: "PDF complet",
    description:
      "Résidence permanente, entrée express, PVT, visa de travail : toutes les voies d'immigration vers le Canada expliquées pas à pas.",
    descriptionLongue:
      "Le Canada est la destination numéro 1 pour l'immigration depuis l'Afrique francophone, grâce à ses programmes accessibles et sa politique d'accueil. Ce guide couvre toutes les voies d'immigration : l'Entrée express (système de points CRS, comment maximiser votre score), les programmes des provinces (PNP — chaque province a ses propres critères), le Programme des travailleurs qualifiés, le PVT (Permis Vacances-Travail), le visa de travail avec EIMT, le regroupement familial, et le programme québécois (arrima). Pour chaque voie, vous trouverez les conditions exactes, les documents à préparer, les frais officiels, les délais réels de traitement, et les stratégies pour augmenter vos chances. Le guide inclut aussi les premiers pas après l'arrivée (NAS, carte santé, logement, emploi) et les pièges courants qui ralentissent ou bloquent les dossiers.",
    prix: 2070,
    pays: ["Canada"],
    drapeaux: ["🇨🇦"],
    image: "/guides/canada.jpg",
    lienAchat: `${BOUTIQUE}`,
    contenu: [
      "Entrée express et système de points CRS",
      "Programmes des provinces (PNP) détaillés",
      "PVT (Permis Vacances-Travail) : conditions et candidature",
      "Visa de travail avec EIMT",
      "Programme québécois (Arrima)",
      "Regroupement familial",
      "Premiers pas après l'arrivée (NAS, carte santé, logement)",
      "Stratégies pour maximiser votre score CRS",
    ],
    faq: [
      { q: "Quel est le score CRS minimum pour être invité ?", r: "Le score change à chaque tirage (généralement entre 450 et 500 points). Le guide vous montre comment calculer votre score et les stratégies pour l'augmenter." },
      { q: "Le Québec a-t-il un système différent ?", r: "Oui, le Québec a son propre programme (Arrima) avec des critères différents, et le français y est un atout majeur. Le guide couvre les deux systèmes." },
      { q: "Combien de temps prend l'Entrée express ?", r: "En moyenne 6 mois entre l'invitation et la résidence permanente. Mais la préparation du dossier peut prendre 2-3 mois supplémentaires. Le guide détaille chaque étape avec les délais réels." },
    ],
  },
];

export function trouverGuide(slug: string): GuideEbook | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function prixFormate(prix: number): string {
  return prix.toLocaleString("fr-FR") + " FCFA";
}

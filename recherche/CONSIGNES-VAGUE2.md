# Recherches Smart TRAVEL, deuxième vague (16 novembre 2026)

Lire d'abord `recherche/CONSIGNES.md` (règles communes, outils, forme du fichier « destination »). Ce fichier-ci les
complète. En cas de doute, l'exactitude passe avant tout : une valeur introuvable vaut `null`, avec une explication dans
`points_incertains`. Rien n'est inventé, rien n'est arrondi.

Exemples complets déjà validés, à imiter : `recherche/DE.json` (études), `recherche/LU.json` (travail),
`recherche/CA.json`, `recherche/IT.json`.

## Budget de recherche (le poste est partagé par plusieurs chercheurs)
- WebSearch : 20 appels AU PLUS pour toute la mission. Servez-vous-en pour trouver les bonnes pages, puis lisez-les.
- Lire une page officielle : `curl -sL -A "Mozilla/5.0" "<adresse>" -o <fichier>` puis lire le fichier (grep, Read avec
  offset/limit). C'est gratuit et sans limite. WebFetch est refusé sur ce poste.
- Agent Reach (`"/c/Users/FRANK SIMO/.local/bin/agent-reach.exe"`) : seulement pour YouTube et Reddit (le terrain),
  10 appels au plus, une commande à la fois (il a une limite de débit partagée).
- Dossier de travail pour les fichiers lus : `E:\travaux-claude\recherche-vague2\<CODE>\` (jamais sur le disque C:).

## Ce qui est attendu en plus de CONSIGNES.md

### 1. Preuve de fonds : écrire le `detail` d'une de ces quatre façons (l'outil d'import les lit)
- Somme totale : `"montant": 11904` et un `detail` qui explique.
- Par mois : `"montant": 992` et un `detail` qui COMMENCE par « par mois » (ex. « par mois, pendant 9 mois au plus… »).
- Par jour (voyage) : `"montant": 65` et un `detail` qui contient « par jour ».
- Visa de travail sans somme exigée : `"montant": null` et un `detail` qui contient « Pas de somme à bloquer » ou
  « aucune somme ». Fonds demandés mais aucun chiffre publié : `"montant": null` et « aucun montant fixe » dans `detail`.

### 2. Billet d'avion, à ajouter à la racine du fichier destination
```json
"vol_depuis_douala": { "depuis": "Douala", "vers": "Lisbonne", "prix_aller_simple_min": 0, "prix_aller_simple_max": null,
  "devise": "EUR", "compagnies": ["…"], "note": "Estimation : comment le prix a été relevé, escales.", "source": "https://…" }
```
Un relevé de comparateur (Kayak, Momondo, Google Flights, site d'une compagnie) suffit, avec la date dans `note`.

### 3. La vitrine du pays : un SECOND fichier `recherche/vitrine/<CODE>.json`
C'est ce qui donne envie sur la page publique du pays. Même exigence : chaque chiffre a sa source officielle.
On vend des OPPORTUNITÉS RÉELLES, jamais une promesse : pas de « visa facile », pas de « garanti », pas de salaire
« moyen » tiré d'un blog. Une porte fermée en ce moment (exemple : le Royaume-Uni refuse les visas étudiants des
Camerounais depuis le 26/03/2026) se dit dans `prudence`.
```json
{
  "code": "PT",
  "nom": "Portugal",
  "verifie_le": "2026-11-16",
  "ville_phare": "Lisbonne",
  "accroche": "Une phrase courte et vraie qui donne envie (12 à 20 mots), sans chiffre, sans promesse.",
  "atouts": [ { "titre": "3 à 6 mots", "texte": "Une ou deux phrases concrètes.", "source": "https://…" } ],
  "opportunites": [
    { "type": "travail | etudes | bourse | apres_etudes | langue | voyage",
      "titre": "Nom court de l'opportunité (ex. Visa de recherche d'emploi)",
      "texte": "Deux ou trois phrases : pour qui, ce que ça ouvre, la condition principale.",
      "chiffre": { "valeur": 870, "devise": "EUR", "unite": "mois | an | heure | semaine | jour | total | annees | mois_duree",
                   "libelle": "Salaire minimum national" },
      "source": "https://… (page officielle)" }
  ],
  "metiers_recherches": [ { "nom": "Infirmier", "source": "https://… liste officielle des métiers en pénurie" } ],
  "bourses": [ { "nom": "", "organisme": "", "niveaux": ["licence", "master", "doctorat"], "couvre": "ce qu'elle paie",
                 "periode": "quand on dépose, si c'est publié", "url": "https://… page officielle" } ],
  "prudence": [ "Ce qui est fermé, difficile ou risqué en ce moment, dit simplement, avec la raison." ],
  "photos": [ { "fichier": "https://upload.wikimedia.org/wikipedia/commons/…", "page": "https://commons.wikimedia.org/wiki/File:…",
                "auteur": "", "licence": "CC BY-SA 4.0", "description": "Lisbonne, le quartier de l'Alfama au coucher du soleil" } ]
}
```
- `atouts` : 3 à 5. `opportunites` : 4 à 8, au moins une pour le travail et une pour les études quand elles existent.
  `chiffre` vaut `null` quand il n'y a pas de chiffre officiel. `unite: "annees"` ou `"mois_duree"` sert aux durées
  (ex. « 2 ans pour chercher un emploi après le diplôme »).
- `metiers_recherches` : seulement depuis une liste OFFICIELLE de métiers en pénurie (ministère, agence pour l'emploi,
  EURES « shortage occupations »), 10 au plus. Liste vide si aucune liste officielle n'existe.
- `bourses` : seulement des bourses officielles ouvertes aux Africains (gouvernement, université publique, agence),
  avec la page officielle. 4 au plus.
- `photos` : 2 ou 3 photos de Wikimedia Commons, belles et lumineuses, qui montrent le pays tel qu'on rêve d'y vivre
  (ville emblématique, université, paysage connu), licence CC0, domaine public, CC BY ou CC BY-SA SEULEMENT, au moins
  1600 pixels de large. Donner l'adresse DIRECTE du fichier original (`upload.wikimedia.org/…`), la page du fichier,
  l'auteur et la licence exactement comme sur la page. Ne pas télécharger les photos.
- Vérifier le JSON avec `node -e "JSON.parse(require('fs').readFileSync('<fichier>','utf8'))"`.

## Ce qu'il faut rendre
Les fichiers `recherche/<CODE>.json` et `recherche/vitrine/<CODE>.json` de chaque pays de la mission, puis un résumé
de 12 lignes au plus : ce qui est solide, ce qui reste incertain, et toute porte fermée ou tout risque fort découvert.
Ne touchez à aucun autre fichier du dossier `smart-travel`.

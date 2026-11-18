# Smart TRAVEL — « Où aller sans visa ? » et « Voyager dans le pays » (plan du 18/11/2026)

## Les 4 pays de départ remplis en premier
Cameroun, Côte d'Ivoire, Sénégal, Gabon. Les 10 autres pays du site suivent ensuite.

## Pages

### 1. `/sans-visa` — Où aller sans visa ?
- En haut : « Je pars de [Cameroun ▾] » (le pays du profil est choisi d'avance).
- 4 onglets bien séparés, chacun avec sa couleur :
  1. **Sans visa** (on montre juste son passeport)
  2. **Visa à l'arrivée** (on paie à l'aéroport ou à la frontière)
  3. **Visa en ligne / e-visa ou autorisation électronique** (à demander avant de partir)
  4. **Visa obligatoire** (ambassade) — renvoie vers /demarches
- Filtres : Afrique / Europe / Amériques / Asie / Océanie ; recherche par nom de pays.
- Carte de chaque pays : drapeau, durée autorisée, frais d'entrée, billet indicatif depuis la capitale, petite pastille « vérifié le JJ/MM/AAAA » + nom de la source.
- Bandeau honnête : « Les règles changent. Vérifiez toujours avec la compagnie aérienne et l'ambassade avant d'acheter le billet. Smart TRAVEL ne délivre pas de visa. »

### 2. `/sans-visa/[depart]/[arrivee]` — Fiche d'un pays (ex. `/sans-visa/cm/benin`)
- Le régime et la durée, les papiers demandés (passeport valable 6 mois, carnet de fièvre jaune…), le lien du portail officiel (e-visa).
- Frais d'entrée officiels ou « non affiché, appeler le … ».
- Billet indicatif (prix relevé tel jour sur tel site, marqué « estimation »), bouton vers `/billet`.
- Contacts sur place : ambassade du pays de départ, ambassade du pays d'arrivée chez nous, office du tourisme, agences partenaires → boutons **Appeler** et **WhatsApp**.
- En bas : « Source : … consultée le … ».

### 3. `/transports` — Voyager dans le pays
- Recherche « De [Douala] vers [Yaoundé] » + choix du pays.
- Résultat : toutes les façons d'y aller, rangées par **bus / train / avion / bateau** : opérateur, durée, horaires, tarif (ou « tarif non affiché, appeler le … »), lieu de départ, boutons Appeler / WhatsApp / Réserver en ligne.

### 4. `/transports/[pays]` — Fiche du pays
- Les opérateurs (agences de bus, train, compagnies aériennes, bateaux), les gares, agences et aéroports avec adresse, numéro, carte.
- Les grandes lignes du pays en tableau.

### Liens vers ces pages
- Accueil (2 nouvelles cartes animées), tunnel (après le questionnaire), page `/billet` (si « pas de visa » : « Voici où vous pouvez aller sans visa »), menu de l'espace membre.

### Admin `/admin/voyage`
- Liste des fiches « à revérifier » (plus de 90 jours ou changement repéré), bouton « Vérifié aujourd'hui », ajout d'un contact ou d'un tarif.

## Rangement en base (nouvelles tables)
- `tv_visa_regles` : pays de départ, pays d'arrivée, régime (sans visa / à l'arrivée / e-visa / autorisation électronique / obligatoire), durée en jours, frais (montant + devise, ou vide = « non affiché »), papiers, lien du portail, **source**, **date de vérification**, état (« confirmé par la source officielle » / « à confirmer »).
- `tv_visa_contacts` : ambassades, offices du tourisme, agences (adresse, téléphone, WhatsApp, site, source, date).
- `tv_billets_indicatifs` : prix d'appel relevé (ville de départ → arrivée, compagnie, date du relevé, site).
- `tv_transport_operateurs`, `tv_transport_lieux` (gares, agences, aéroports, ports), `tv_transport_lignes` (de → vers, mode, durée, horaires, tarif ou « non affiché », source, date).
- `tv_maj_journal` : chaque mise à jour (date, ce qui a changé).

## Sources (aucun chiffre sans source ; ce qui n'est pas publié = « non affiché, appeler »)

### Visas
| Source | Rôle |
|---|---|
| Portails officiels des pays d'arrivée (ex. evisa.bj, evisa.gov.et, etakenya.go.ke, irembo.gov.rw…) | Règle, durée, frais officiels — **source affichée** |
| Ambassades et ministères des Affaires étrangères (MINREX diplomatie.cm, diplomatie.gouv.ci, diplomatie.gouv.sn, diplomatie.gouv.ga) | Contacts, ambassades à l'étranger |
| Textes CEMAC (Règlement 01/99-UEAC, exemption en vigueur 2026) et CEDEAO (protocole de libre circulation) | Libre circulation régionale |
| IATA Travel Centre (Timatic, la base des compagnies aériennes) | Contrôle croisé : c'est ce que regarde l'agent au comptoir |
| Liste ouverte passportindex.org (fichier GitHub imorte/passport-index-data, mis à jour chaque mois) | **Seulement pour repérer** les pays et les changements ; chaque ligne reste « à confirmer » tant que la source officielle n'est pas lue |

### Billets indicatifs
- Prix relevé sur le site de la compagnie ou un comparateur, avec la date du relevé, affiché « estimation, change chaque jour » (même règle que les destinations actuelles).

### Transports
| Pays | Sources |
|---|---|
| Cameroun | Camrail (train Douala–Yaoundé–Ngaoundéré, camrail.cm), ADC (aéroports, adcsa.aero), Camair-Co, agences routières (Général Express, Buca Voyages, Touristique Express, Finexs, United Express…) par leurs sites et pages officielles |
| Côte d'Ivoire | UTB, Sitarail (train Abidjan–Ouagadougou), Air Côte d'Ivoire, ministère des Transports (transports.gouv.ci), aéroports |
| Sénégal | SETER (TER), Dakar Dem Dikk (lignes interurbaines), COSAMA (bateau Dakar–Ziguinchor), Air Sénégal, AIBD |
| Gabon | SETRAG (Transgabonais Owendo–Franceville), compagnies aériennes intérieures, aéroport de Libreville |

Constat de la recherche du 18/11 : la plupart des agences de bus et des trains ne publient pas leurs tarifs en ligne (Camrail, SETRAG, agences de Douala). On affichera donc souvent « tarif non affiché, appeler le … » avec le vrai numéro de l'agence, plutôt qu'un vieux chiffre trouvé dans un article.

## Mise à jour régulière
1. Chaque mois, un script relit la liste ouverte et signale chaque pays dont la règle a changé → la fiche passe « à revérifier » dans l'admin.
2. Toute fiche vérifiée il y a plus de 90 jours passe « à revérifier ».
3. Une page de l'admin montre la file ; on relit la source officielle et on clique « Vérifié aujourd'hui ».
4. Chaque changement est noté dans `tv_maj_journal`.

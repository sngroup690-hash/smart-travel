# Écrire un sujet de l'académie de langues (Smart TRAVEL)

Un sujet = un fichier JSON dans `data/langues/sujets/`, nommé `<examen>-<épreuve>-<numéro>.json` en minuscules avec des tirets :
`tcf-canada-co-1.json`, `tef-canada-ce-1.json`, `tcf-tp-msl-1.json`, `goethe-b1-hoeren-1.json`, `goethe-b2-schreiben-1.json`…

Le format exact de chaque épreuve (nombre de questions, parties, forme des choix, niveaux, nombre d'écoutes, tâches) est dans
`data/langues/fiches.json`. Lis la fiche de ton épreuve AVANT d'écrire. Deux sujets complets servent d'exemples :
`data/langues/sujets/tcf-canada-ce-1.json` (lecture, 39 questions) et `data/langues/sujets/goethe-a1-lesen-1.json` (allemand).

## Règle de droit (non négociable)
- Tout est ORIGINAL : aucun texte, aucune question, aucun enregistrement repris d'un sujet officiel, d'un Modellsatz ou
  Übungssatz du Goethe-Institut, de TV5MONDE, RFI, DW, d'un manuel ou d'un site de préparation. Ne va pas les lire pour t'en
  inspirer : on connaît le format, on écrit nos propres documents.
- Pas de personne réelle connue, pas de marque citée en bien ou en mal, pas de chiffre qui pourrait passer pour une
  information officielle (prix d'un visa, d'un examen…). Les lieux réels sont permis (Douala, Montréal, Berlin…).

## Qualité
- Langue impeccable : français ou allemand justes, naturels, au niveau visé. Relis chaque phrase deux fois.
- Ancrer dans la vie des candidats sans changer le format : Douala, Yaoundé, Abidjan, Dakar, Montréal, Québec, Berlin,
  Hambourg, Vienne, Zurich, la recherche de logement, le travail, les études, les démarches, la santé, les loisirs.
- Une seule bonne réponse, sans discussion possible ; les mauvais choix sont plausibles (pièges du texte : un chiffre voisin,
  un mot du texte détourné, une idée vraie mais qui ne répond pas à la question).
- Bonnes réponses réparties : pour A, B, C, D environ un quart chacune, jamais 4 fois la même lettre de suite (le
  contrôle le refuse) ; pour a, b, c pareil ; pour richtig/falsch et ja/nein, à peu près moitié-moitié.
- `explication` : pourquoi la bonne réponse est la bonne, EN FRANÇAIS, en citant le passage exact entre « » (pour l'allemand :
  le passage allemand entre « », puis sa traduction). `explications` : une phrase par mauvais choix (clé = la lettre),
  qui dit pourquoi il est faux, en citant le texte. Au moins 20 caractères pour l'explication, 15 pour chaque mauvais choix.
- `competence` d'une question : `idee_generale`, `detail`, `intention`, `implicite`, `vocabulaire` ou `grammaire`.
- Énoncés et choix dans la langue de l'examen (TCF/TEF : français ; Goethe : allemand, comme le jour J). Explications en
  français pour tous.

## Questions à choix (lecture, écoute, structures de la langue)
```json
{
  "examen": "TEF_CANADA", "epreuve": "CE", "numero": 1, "titre": "Sujet 1", "publie": true,
  "origine": "Sujet original Smart TRAVEL, écrit le 16/11/2026 au format …",
  "textes": [ { "ordre": 1, "genre": "Annonce", "titre": "", "contenu": "…" } ],
  "questions": [
    { "ordre": 1, "partie": 1, "niveau": "A2", "competence": "detail", "texte": 1, "enonce": "…",
      "choix": [ { "cle": "A", "texte": "…" }, { "cle": "B", "texte": "…" }, { "cle": "C", "texte": "…" }, { "cle": "D", "texte": "…" } ],
      "bonne": "C", "explication": "…", "explications": { "A": "…", "B": "…", "D": "…" } }
  ]
}
```
- `ordre` des questions : 1, 2, 3… sans trou ; `partie` = numéro de la partie dans la fiche, dans l'ordre.
- Un texte peut servir à plusieurs questions (même `texte`). Chaque texte sert au moins à une question.
- Forme des choix (champ `choix` de la partie ou de l'épreuve dans la fiche) :
  `ABCD` (clés A, B, C, D), `abc`, `ab`, `RF` (clés `R` « Richtig » et `F` « Falsch »), `JN` (clés `J` « Ja » et `N` « Nein »),
  `liste` (associations : 2 à 12 clés, par exemple `a` à `j` plus `0` « keine Anzeige » ou `x` ; MÊMES choix pour toutes les
  questions de la partie, dans le même ordre), `melange` (chaque question est soit R/F, soit a/b/c).
- Pour une association, le document à lire (toutes les annonces, tous les avis…) est UN texte, et chaque question y renvoie.
  Les choix reprennent en quelques mots chaque annonce (« a — Cours de natation pour adultes »).
- Quand l'examen réel montre des images (TEF CO questions 1 à 4, Goethe A2 Hören Teil 2), les choix sont des descriptions
  courtes de chaque image : « Image A : une femme paie à la caisse d'un supermarché ».
- TCF (Canada et tout public) : difficulté progressive (jamais un niveau plus bas après un plus haut) et nombre de questions par
  niveau exactement celui de la fiche (`niveaux`). Les documents grandissent avec le niveau (A1 : 15 à 40 mots ; B2 : 120 à 220 ;
  C1-C2 : 220 à 400 en lecture).
- TEF : tous les niveaux de A1 à C2 présents, à peu près croissants dans chaque section.
- Goethe : toutes les questions au niveau de l'examen (A1, A2, B1 ou B2) ; `niveau` = ce niveau partout.

## Écoutes (compréhension orale)
Chaque texte d'écoute n'a pas de `contenu` : il a des `audio.repliques`, que le relais transforme en voix (voix neuronales).
La transcription est fabriquée toute seule et montrée APRÈS la réponse.
```json
{ "ordre": 3, "genre": "Message sur répondeur", "titre": "Vous écoutez votre messagerie.",
  "audio": { "accent": "fr-CA", "repliques": [
    { "voix": "femme", "texte": "Bonjour madame Ndongo, c'est Julie, de la clinique du Plateau." },
    { "voix": "femme", "texte": "Votre rendez-vous de jeudi est déplacé à vendredi, à neuf heures et demie." } ] } }
```
- `accent` : `fr-FR`, `fr-CA`, `fr-BE`, `fr-CH` (français) ; `de-DE`, `de-AT`, `de-CH` (allemand). Une réplique peut porter
  son propre `accent`. Varie les accents (TCF et TEF Canada : surtout `fr-CA` et `fr-FR` ; Goethe : surtout `de-DE`, un peu
  `de-AT` et `de-CH`).
- `voix` : `femme`, `homme`, `femme2`, `homme2` (deux voix de femme et deux d'homme par accent). Une même personne garde la
  même voix tout le long ; deux personnes différentes ont deux voix différentes.
- `titre` : la situation affichée avant l'écoute, comme dans l'examen (« Vous entendez cette annonce dans une gare. »).
- Écrire comme on PARLE : phrases orales, hésitations rares et naturelles, reprises (« euh » au plus une fois), pas de
  didascalies, pas de crochets, pas de « < > { } [ ] », pas d'abréviations. Heures, prix et numéros écrits en toutes lettres
  quand la lecture pourrait hésiter (« neuf heures et demie », « douze euros cinquante », « le zéro six, douze, trente-quatre ») ;
  les années et les petits nombres simples peuvent rester en chiffres.
- Durée parlée (environ 150 mots par minute) : A1-A2 15 à 45 secondes ; B1 30 à 90 ; B2 60 à 150 ; C1-C2 90 à 200 (un exposé
  ou un débat Goethe B1-B2 peut aller jusqu'à 4 minutes, en un seul texte qui sert à plusieurs questions). 900 mots au plus.
- Les annonces, messages, émissions et interviews sont des mises en scène originales : animateur, invités, passants
  imaginaires, avec des prénoms variés (africains, québécois, allemands…).
- Goethe « qui dit quoi » : le texte commence par la présentation des trois personnes (« Bei uns im Studio sind heute … ») et
  les choix `a`, `b`, `c` sont leurs rôles (« a Moderatorin », « b Herr Brandt », « c Frau Yilmaz »).

## Tâches d'expression (écrit et oral)
Une épreuve d'expression n'a ni `textes` ni `questions` (tableaux vides) mais des `taches` :
```json
{ "examen": "TCF_CANADA", "epreuve": "EE", "numero": 1, "titre": "Sujet 1", "publie": true, "textes": [], "questions": [],
  "taches": [
    { "ordre": 1, "partie": 1, "titre": "Tâche 1",
      "consigne": "Vous venez d'emménager à Montréal. Écrivez un message à vos voisins pour …",
      "documents": [ { "titre": "Document 1", "texte": "…" } ],
      "points": ["…", "…", "…"],
      "formulaire": [ { "champ": "Vorname", "attendu": ["Amina"] } ],
      "examinateur": { "role": "…", "infos": "…", "ouverture": "…" } }
  ] }
```
- Une tâche par partie de la fiche, dans l'ordre (`partie` = numéro de la partie).
- `consigne` : telle que le candidat la lit le jour J, dans la langue de l'examen, avec le destinataire, le but et le nombre de
  mots (pour l'oral : la durée). 40 caractères au moins.
- `documents` : ce qu'il faut lire avant d'écrire ou de parler (deux opinions pour la tâche 3 du TCF, début du fait divers pour
  la section A du TEF, annonce pour l'oral du TEF, carte ou diapositives décrites pour le Goethe…).
- `points` : les points imposés à traiter (Goethe : les 3 Leitpunkte ; B1 Sprechen Teil 2 : les 5 diapositives ; cartes-mots).
- `formulaire` (Goethe A1 Schreiben Teil 1 SEULEMENT) : 5 cases ; un document décrit la situation (qui donne toutes les
  informations) ; `attendu` = les réponses acceptées (orthographes possibles).
- `examinateur` (tâches d'oral en échange, `mode: "dialogue"` dans la fiche) : `role` = qui joue l'IA (examinateur, loueur,
  ami, partenaire d'examen) et comment il se comporte ; `infos` = tout ce qu'il sait et pourra répondre (prix, horaires,
  conditions, objections de l'ami…), assez détaillé pour 10 questions ; `ouverture` = sa première phrase, dans la langue de
  l'examen. Pour une tâche `mode: "oral"` (monologue), pas d'`examinateur`.

## Contrôler son fichier (obligatoire, autant de fois que nécessaire)
Dans `C:\Users\FRANK SIMO\Documents\smart-travel` :
```
npx vitest run lib/travel/langues/sujets.test.ts -t "<nom-du-fichier>.json"
```
Le contrôle doit être vert. Il vérifie : nombre exact de questions et de tâches, parties, forme des choix, niveaux, une bonne
réponse dans les choix, une explication pour chaque mauvais choix, voix et accents, longueur des écoutes, répartition des lettres.
Il ne vérifie pas la langue ni le sens : c'est à toi de relire.

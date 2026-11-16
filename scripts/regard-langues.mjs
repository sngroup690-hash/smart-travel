// Essai à l'écran de l'académie de langues, SANS compte : Edge sans fenêtre, format téléphone.
//   node scripts/regard-langues.mjs <adresse du site> <dossier des captures>
// Personne ne se connecte : une session de démonstration est posée dans le navigateur d'essai, et les appels
// à la base sont interceptés puis rendus par une copie locale des règles (mêmes formes que les fonctions tv_lg_*
// de supabase/migrations/004_tv_langues.sql), nourrie par les sujets de data/langues/sujets.
// Ce que cet essai prouve : les écrans (minuteur, navigation, correction, bilan, estimation).
// Ce qu'il ne prouve pas : la base elle-même, contrôlée à part en SQL avec un compte simulé puis annulé.

// Le profil temporaire d'Edge est créé sur le disque dur E: (jamais sur C:, toujours presque plein)
// et supprimé à la fin, comme dans scripts/regard.mjs : un essai ne laisse rien derrière lui.
// Les captures aussi vont de préférence sur E: (par exemple E:/travaux-claude/regard-travel/captures-langues/…).

import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const [site, dossier] = process.argv.slice(2);
if (!site || !dossier) throw new Error("usage : node scripts/regard-langues.mjs <adresse du site> <dossier des captures>");
mkdirSync(dossier, { recursive: true });
const RACINE = new URL("../", import.meta.url);
const lire = (chemin) => JSON.parse(readFileSync(new URL(chemin, RACINE), "utf8"));

// ---------------------------------------------------------------- Copie locale des règles de la base
const fiches = lire("data/langues/fiches.json");
const ficheDe = (examen, epreuve) => fiches.examens.find((e) => e.code === examen)?.epreuves.find((p) => p.code === epreuve);
const transcription = (t) => {
  if (!t.audio) return t.contenu ?? "";
  const lignes = t.audio.repliques.map((r) => r.texte.trim());
  return new Set(t.audio.repliques.map((r) => r.voix)).size > 1 ? lignes.map((l) => `— ${l}`).join("\n") : lignes.join("\n");
};
const sujets = readdirSync(new URL("data/langues/sujets/", RACINE))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => {
    const s = lire(`data/langues/sujets/${f}`);
    const fiche = ficheDe(s.examen, s.epreuve);
    const textes = s.textes.map((t) => {
      const premiere = s.questions.find((q) => q.texte === t.ordre);
      const partie = fiche?.parties.find((p) => p.numero === (premiere?.partie ?? 1));
      return { ...t, id: randomUUID(), contenu: transcription(t), ecoutes: t.audio ? (partie?.ecoutes ?? fiche?.ecoutes ?? 1) : null };
    });
    return {
      ...s,
      id: randomUUID(),
      textes,
      questions: s.questions.map((q) => ({ ...q, id: randomUUID(), texteId: q.texte ? textes.find((t) => t.ordre === q.texte).id : null })),
      taches: (s.taches ?? []).map((k) => ({ ...k, id: randomUUID(), partie: k.partie ?? k.ordre })),
    };
  });
const toutes = new Map(sujets.flatMap((s) => s.questions.map((q) => [q.id, { ...q, sujet: s }])));
const toutesTaches = new Map(sujets.flatMap((s) => s.taches.map((k) => [k.id, k])));
// Un enregistrement court et valide (1,5 s de son très faible en mp3, fabriqué par ffmpeg) : l'écoute d'essai.
const SILENCE_MP3 = (() => {
  const fichier = join(mkdtempSync(join(existsSync("E:/") ? "E:/" : tmpdir(), "regard-son-")), "essai.mp3");
  const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=1.5", "-af", "volume=0.05", "-ac", "1", "-ar", "22050", "-b:a", "32k", fichier]);
  if (r.status !== 0) throw new Error("ffmpeg est nécessaire pour fabriquer l'écoute d'essai.");
  const donnees = readFileSync(fichier).toString("base64");
  rmSync(join(fichier, ".."), { recursive: true, force: true });
  return `data:audio/mpeg;base64,${donnees}`;
})();
const UTILISATEUR = randomUUID();
const passages = new Map();
const reglages = { acces: "ESSAI", secondesExamen: null };
const DESTINATION = "CA";

function bilanDe(p) {
  const lignes = p.questions.map((id) => ({ q: toutes.get(id), r: p.reponses.get(id) }));
  const grouper = (cle) => {
    const sortie = {};
    for (const { q, r } of lignes) {
      const k = String(q[cle] ?? "");
      sortie[k] ??= { total: 0, justes: 0 };
      sortie[k].total += 1;
      if (r?.juste) sortie[k].justes += 1;
    }
    return sortie;
  };
  return {
    total: lignes.length,
    repondues: lignes.filter((l) => l.r && l.r.choix !== "").length,
    justes: lignes.filter((l) => l.r?.juste).length,
    parNiveau: grouper("niveau"),
    parPartie: grouper("partie"),
    parCompetence: grouper("competence"),
  };
}

function clore(p) {
  if (p.termineLe) return;
  if (p.mode === "EXAMEN") for (const id of p.questions) if (!p.reponses.has(id)) p.reponses.set(id, { choix: "", juste: false, le: Date.now() });
  p.termineLe = new Date().toISOString();
  p.bilan = bilanDe(p);
}

function etatDe(p) {
  const fini = Boolean(p.termineLe);
  const lignes = p.questions.map((id) => toutes.get(id));
  const idsTextes = new Set(lignes.map((q) => q.texteId).filter(Boolean));
  return {
    id: p.id,
    mode: p.mode,
    examen: p.examen,
    epreuve: p.epreuve,
    partie: p.partie,
    sujet: p.sujet ? { numero: p.sujet.numero, titre: p.sujet.titre } : null,
    commenceLe: p.commenceLe,
    limiteLe: p.limiteLe,
    termineLe: p.termineLe,
    maintenant: new Date().toISOString(),
    termine: fini,
    bilan: p.bilan,
    textes: sujets
      .flatMap((s) => s.textes)
      .filter((t) => idsTextes.has(t.id))
      .map((t) => {
        const repondue = lignes.some((q) => q.texteId === t.id && p.reponses.has(q.id));
        return { id: t.id, genre: t.genre ?? "", titre: t.titre ?? "", ecoute: Boolean(t.audio), ecoutes: t.ecoutes, audioUrl: null, contenu: !t.audio || fini || (p.mode !== "EXAMEN" && repondue) ? t.contenu : null };
      }),
    taches: (p.taches ?? []).map((id, i) => {
      const k = toutesTaches.get(id);
      const d = p.productions?.get(id);
      return {
        id, numero: i + 1, partie: k.partie, titre: k.titre ?? "", consigne: k.consigne, documents: k.documents ?? [], points: k.points ?? [],
        formulaire: k.formulaire ? k.formulaire.map((c) => c.champ) : null, dialogue: Boolean(k.examinateur),
        production: d ? { texte: d.texte ?? "", formulaire: d.formulaire ?? null, transcription: d.transcription ?? "", tours: d.tours ?? [], secondes: d.secondes ?? null, etat: d.etat ?? "brouillon", correction: d.correction ?? null } : null,
      };
    }),
    questions: lignes.map((q, i) => {
      const r = p.reponses.get(q.id);
      return {
        id: q.id,
        numero: i + 1,
        partie: q.partie ?? 1,
        niveau: q.niveau,
        competence: q.competence ?? "",
        texteId: q.texteId,
        enonce: q.enonce,
        choix: q.choix,
        reponse: r && r.choix !== "" ? r.choix : null,
        correction: fini || (p.mode !== "EXAMEN" && r) ? { bonne: q.bonne, juste: Boolean(r?.juste), explication: q.explication, explications: q.explications } : null,
      };
    }),
  };
}

function erreursDe(examen, epreuve) {
  const derniere = new Map();
  for (const p of passages.values()) {
    if (p.examen !== examen || p.epreuve !== epreuve) continue;
    for (const [id, r] of p.reponses) if (!derniere.has(id) || derniere.get(id).le <= r.le) derniere.set(id, r);
  }
  return [...derniere].filter(([, r]) => !r.juste).sort((a, b) => a[1].le - b[1].le).map(([id]) => id);
}

const refus = (message, code = "42501") => ({ erreur: { code, message, details: null, hint: null } });

const regles = {
  tv_lg_catalogue() {
    return {
      profil: true,
      acces: reglages.acces,
      complet: reglages.acces !== "EXPIRE",
      correctionsJour: reglages.acces !== "EXPIRE" ? 30 : 1,
      destination: DESTINATION,
      projet: "TRAVAIL",
      testLangue: "Français : TEF Canada ou TCF Canada, les quatre épreuves (texte de démonstration de l'essai à l'écran).",
      entrainementJour: 10,
      examensApresEssai: 0,
      faitesAujourdhui: 0,
      epreuves: fiches.examens.flatMap((e) =>
        e.epreuves
          .filter((ep) => sujets.some((s) => s.examen === e.code && s.epreuve === ep.code && s.publie))
          .map((ep) => {
            const miens = [...passages.values()].filter((p) => p.examen === e.code && p.epreuve === ep.code);
            return {
              examen: e.code,
              epreuve: ep.code,
              sujets: sujets.filter((s) => s.examen === e.code && s.epreuve === ep.code && s.publie).length,
              erreurs: erreursDe(e.code, ep.code).length,
              enCours: miens.filter((p) => !p.termineLe).map((p) => ({ id: p.id, mode: p.mode, partie: p.partie, commenceLe: p.commenceLe, limiteLe: p.limiteLe, total: p.questions.length, repondues: p.reponses.size })),
              resultats: miens.filter((p) => p.termineLe && (p.mode === "EXAMEN" || p.taches?.length)).reverse().slice(0, 5).map((p) => ({ id: p.id, termineLe: p.termineLe, bilan: p.bilan, mode: p.mode })),
            };
          }),
      ),
    };
  },
  tv_lg_commencer({ p_examen, p_epreuve, p_mode, p_partie = null }) {
    const epreuve = fiches.examens.find((e) => e.code === p_examen)?.epreuves.find((e) => e.code === p_epreuve);
    if (!epreuve) return refus("Épreuve introuvable.", "P0002");
    const partie = p_mode === "ENTRAINEMENT" ? p_partie : null;
    const ouvert = [...passages.values()].find((p) => p.examen === p_examen && p.epreuve === p_epreuve && p.mode === p_mode && !p.termineLe && p.partie === partie);
    if (ouvert && p_mode !== "REVISION") return etatDe(ouvert);
    if (ouvert) clore(ouvert);
    if (reglages.acces === "EXPIRE" && p_mode === "EXAMEN") return refus("L'examen blanc est réservé à la formule Complet.");
    let ids;
    let sujet = null;
    if (epreuve.production) {
      sujet = sujets.find((s) => s.examen === p_examen && s.epreuve === p_epreuve && s.publie);
      if (!sujet) return refus("Aucun sujet n'est encore ouvert pour cette épreuve.", "P0002");
      const taches = sujet.taches.filter((k) => p_mode === "EXAMEN" || partie === null || k.partie === partie).map((k) => k.id);
      const duree = reglages.secondesExamen ?? epreuve.duree * 60;
      const p = { id: randomUUID(), mode: p_mode, examen: p_examen, epreuve: p_epreuve, partie, sujet, questions: [], taches, productions: new Map(), reponses: new Map(), commenceLe: new Date().toISOString(), limiteLe: p_mode === "EXAMEN" ? new Date(Date.now() + duree * 1000).toISOString() : null, termineLe: null, bilan: null };
      passages.set(p.id, p);
      return etatDe(p);
    }
    if (p_mode === "REVISION") {
      ids = erreursDe(p_examen, p_epreuve).slice(0, 20);
      if (!ids.length) return refus("Aucune erreur à revoir pour cette épreuve.", "P0002");
    } else {
      sujet = sujets.find((s) => s.examen === p_examen && s.epreuve === p_epreuve && s.publie);
      if (!sujet) return refus("Aucun sujet n'est encore ouvert pour cette épreuve.", "P0002");
      ids = sujet.questions.filter((q) => p_mode === "EXAMEN" || partie === null || (q.partie ?? 1) === partie).sort((a, b) => a.ordre - b.ordre).map((q) => q.id);
    }
    const duree = reglages.secondesExamen ?? epreuve.duree * 60;
    const p = { id: randomUUID(), mode: p_mode, examen: p_examen, epreuve: p_epreuve, partie, sujet, questions: ids, reponses: new Map(), commenceLe: new Date().toISOString(), limiteLe: p_mode === "EXAMEN" ? new Date(Date.now() + duree * 1000).toISOString() : null, termineLe: null, bilan: null };
    passages.set(p.id, p);
    return etatDe(p);
  },
  tv_lg_repondre({ p_passage, p_question, p_choix }) {
    const p = passages.get(p_passage);
    if (!p) return refus("Passage introuvable.", "P0002");
    if (p.termineLe) return { termine: true, etat: etatDe(p) };
    const q = toutes.get(p_question);
    if (!q || !p.questions.includes(p_question) || !q.choix.some((c) => c.cle === p_choix)) return refus("Choix inconnu.", "22023");
    if (p.mode === "EXAMEN") {
      if (Date.now() > new Date(p.limiteLe).getTime() + 20000) {
        clore(p);
        return { termine: true, etat: etatDe(p) };
      }
      p.reponses.set(q.id, { choix: p_choix, juste: p_choix === q.bonne, le: Date.now() });
      return { termine: false, question: q.id, reponse: p_choix };
    }
    if (!p.reponses.has(q.id)) p.reponses.set(q.id, { choix: p_choix, juste: p_choix === q.bonne, le: Date.now() });
    const r = p.reponses.get(q.id);
    const t = q.texteId ? q.sujet.textes.find((x) => x.id === q.texteId) : null;
    return { termine: false, question: q.id, reponse: r.choix, correction: { bonne: q.bonne, juste: r.juste, explication: q.explication, explications: q.explications }, transcription: t?.audio ? t.contenu : null };
  },
  tv_lg_ecrire({ p_passage, p_tache, p_texte, p_formulaire = null }) {
    const p = passages.get(p_passage);
    if (!p) return refus("Passage introuvable.", "P0002");
    if (p.termineLe) return { termine: true };
    const avant = p.productions.get(p_tache) ?? {};
    if (["envoye", "corrige"].includes(avant.etat)) return refus("Cette tâche est déjà partie à la correction.");
    p.productions.set(p_tache, { ...avant, texte: String(p_texte ?? ""), formulaire: p_formulaire ?? avant.formulaire ?? null, etat: "brouillon" });
    appelsEcrire.push(String(p_texte ?? "").length);
    return { termine: false, enregistre: new Date().toISOString() };
  },
  tv_lg_terminer({ p_passage, p_reponses = null }) {
    const p = passages.get(p_passage);
    if (!p) return refus("Passage introuvable.", "P0002");
    if (!p.termineLe) {
      if (p.mode === "EXAMEN" && p_reponses && Date.now() <= new Date(p.limiteLe).getTime() + 20000) {
        for (const [id, choix] of Object.entries(p_reponses)) {
          const q = toutes.get(id);
          if (q && p.questions.includes(id) && q.choix.some((c) => c.cle === choix)) p.reponses.set(id, { choix, juste: choix === q.bonne, le: Date.now() });
        }
      }
      clore(p);
    }
    return etatDe(p);
  },
  tv_lg_passage({ p_passage }) {
    const p = passages.get(p_passage);
    if (!p) return refus("Passage introuvable.", "P0002");
    if (!p.termineLe && p.mode === "EXAMEN" && Date.now() > new Date(p.limiteLe).getTime() + 20000) clore(p);
    return etatDe(p);
  },
};

const PROFIL = {
  user_id: UTILISATEUR, nom: "Essai", telephone: "+237600000000", projet: "TRAVAIL", pays_depart: "CM", ville_depart: "Douala", destination: DESTINATION, diplome: "LICENCE", domaine: "Informatique",
  experience_ans: 3, langues: ["Français"], passeport: true, passeport_expire: null, situation: "CELIBATAIRE", enfants: 0, capital: 3000000, devise: "XAF", capital_eur: 4573, duree_sejour: null,
  essai_fin: new Date(Date.now() + 5 * 86400000).toISOString(), cree_le: new Date().toISOString(), maj_le: new Date().toISOString(),
};

// Le faux relais (/api/langues/…) : écoutes, correction, voix mise en texte, examinateur. Les réponses suivent la forme du vrai.
const appelsEcrire = [];
const appelsRelais = [];
function correctionEssai(k, ep) {
  const n = ep.notation;
  if (n.type === "goethe") {
    const criteres = n.taches.find((t) => t.numero === k.partie)?.criteres ?? [];
    return { niveau: n.niveau, criteres: criteres.map((c) => ({ nom: c.nom, note: "B", commentaire: "Commentaire d'essai : tâche bien traitée dans l'ensemble." })), consigne: { respectee: true, commentaire: "La consigne est respectée." },
      erreurs: [{ extrait: "ich habe gegeht", correction: "ich bin gegangen", explication: "Le verbe gehen se conjugue avec sein." }], pointsForts: ["Message clair."], aAmeliorer: ["Varier les liens entre les phrases."], versionAmelioree: "Liebe Anna, …", mots: 42, par: "Groq (IA gratuite)" };
  }
  return { ...(n.type === "sur20" ? { note: 11 } : {}), niveau: "B2", criteres: (ep.criteres ?? []).map((c) => ({ nom: c.nom, niveau: "B2", commentaire: "Commentaire d'essai : bonne maîtrise, quelques erreurs." })),
    consigne: { respectee: true, commentaire: "La tâche est faite." }, erreurs: [{ extrait: "je suis aller", correction: "je suis allé", explication: "Participe passé du verbe aller." }],
    pointsForts: ["Texte bien organisé."], aAmeliorer: ["Relire les accords."], versionAmelioree: "Chers voisins, …", mots: 74, par: "Groq (IA gratuite)" };
}
function repondreAuRelais(url, corps) {
  const action = new URL(url).pathname.split("/").pop();
  const c = corps ? JSON.parse(corps) : {};
  appelsRelais.push(action);
  if (action === "audio") return { code: 200, corps: JSON.stringify({ url: SILENCE_MP3, secondes: 0.6 }) };
  const p = passages.get(c.passage);
  const k = toutesTaches.get(c.tache);
  if (!p || !k) return { code: 404, corps: JSON.stringify({ erreur: "Tâche introuvable." }) };
  const ep = ficheDe(p.examen, p.epreuve);
  const d = p.productions.get(k.id) ?? { texte: "", transcription: "", tours: [], etat: "brouillon" };
  if (action === "corriger") {
    if (d.correction) return { code: 200, corps: JSON.stringify({ correction: d.correction }) };
    const correction = k.formulaire
      ? { niveau: "A1", criteres: [{ nom: "Informations du formulaire", note: "B", commentaire: "4 informations justes sur 5." }], formulaire: k.formulaire.map((f, i) => ({ champ: f.champ, reponse: d.formulaire?.[f.champ] ?? "", attendu: f.attendu[0], juste: i !== 4 })), erreurs: [], mots: 0, par: "correction automatique" }
      : correctionEssai(k, ep);
    p.productions.set(k.id, { ...d, etat: "corrige", correction });
    return { code: 200, corps: JSON.stringify({ correction }) };
  }
  if (action === "oral") {
    const transcription = [d.transcription, "Je pense que le téléphone doit rester à la maison pendant les cours."].filter(Boolean).join("\n");
    p.productions.set(k.id, { ...d, transcription, secondes: (d.secondes ?? 0) + (c.secondes ?? 0) });
    return { code: 200, corps: JSON.stringify({ transcription, phrase: "Je pense que le téléphone doit rester à la maison pendant les cours." }) };
  }
  const tours = [...(d.tours ?? [])];
  if (!tours.length) tours.push({ qui: "examinateur", texte: k.examinateur.ouverture });
  if (c.audio) tours.push({ qui: "candidat", texte: "Bonjour, je voudrais connaître les horaires, s'il vous plaît.", secondes: c.secondes ?? 0 });
  if (c.audio || c.fin) tours.push({ qui: "examinateur", texte: c.fin ? "Merci de votre appel, au revoir." : "Bien sûr : nous sommes ouverts du lundi au samedi, de huit heures à vingt et une heures." });
  p.productions.set(k.id, { ...d, tours, secondes: (d.secondes ?? 0) + (c.secondes ?? 0) });
  return { code: 200, corps: JSON.stringify({ phrase: c.audio ? tours.at(-2).texte : "", reponse: tours.at(-1).texte, audio: SILENCE_MP3, tours }) };
}

/** Ce que la « base » d'essai répond à une requête interceptée. */
function repondreALaBase(url, methode, corps) {
  const chemin = new URL(url).pathname;
  if (methode === "OPTIONS") return { code: 204, corps: "" };
  if (chemin.startsWith("/api/langues/")) return repondreAuRelais(url, corps);
  const rpc = chemin.match(/\/rest\/v1\/rpc\/(\w+)$/);
  if (rpc && regles[rpc[1]]) {
    const r = regles[rpc[1]](corps ? JSON.parse(corps) : {});
    return r && r.erreur ? { code: 400, corps: JSON.stringify(r.erreur) } : { code: 200, corps: JSON.stringify(r) };
  }
  if (chemin.endsWith("/rest/v1/tv_profils")) return { code: 200, corps: JSON.stringify([{ ...PROFIL, essai_fin: reglages.acces === "EXPIRE" ? new Date(Date.now() - 86400000).toISOString() : PROFIL.essai_fin }]) };
  if (chemin.endsWith("/rest/v1/tv_abonnements")) return { code: 200, corps: "[]" };
  if (chemin.startsWith("/auth/v1/")) return { code: 200, corps: JSON.stringify(SESSION.user) };
  return { code: 200, corps: "[]" };
}

const base64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const expire = Math.floor(Date.now() / 1000) + 3600;
const SESSION = {
  access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: UTILISATEUR, role: "authenticated", aud: "authenticated", exp: expire, email: "essai@exemple.invalid" })}.simulation`,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: expire,
  refresh_token: "simulation",
  user: { id: UTILISATEUR, aud: "authenticated", role: "authenticated", email: "essai@exemple.invalid", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
};

// ---------------------------------------------------------------- Edge sans fenêtre
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const port = 9300 + Math.floor(Math.random() * 400);
const dossierProfils = existsSync("E:/") ? "E:/travaux-claude/regard-travel" : join(tmpdir(), "regard-travel");
mkdirSync(dossierProfils, { recursive: true });
const profil = mkdtempSync(join(dossierProfils, "profil-langues-"));
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Sans ces réglages, un profil neuf télécharge en arrière-plan des centaines de Mo de composants inutiles ici.
const SOBRE = ["--disable-component-update", "--disable-background-networking", "--disable-sync", "--no-default-browser-check", "--disable-features=OptimizationGuideModelDownloading,OptimizationHintsFetching,OptimizationTargetPrediction,msEdgeOnDeviceModel"];
let edge;
for (const chemin of EDGE) {
  try {
    // Micro simulé (un son d'essai, sans demande d'autorisation) et lecture du son permise : pour jouer l'oral.
    const MICRO = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"];
    edge = spawn(chemin, ["--headless=new", "--disable-gpu", "--no-first-run", ...SOBRE, ...MICRO, `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "--window-size=390,844", "about:blank"], { stdio: "ignore" });
    break;
  } catch {
    edge = undefined;
  }
}
if (!edge) throw new Error("Edge introuvable");

const constats = [];
const erreursPage = [];
const noter = (ok, quoi) => {
  constats.push(`${ok ? "OK   " : "ÉCHEC"} ${quoi}`);
  console.log(constats.at(-1));
};

try {
  let cible;
  for (let i = 0; i < 40 && !cible; i++) {
    await attendre(500);
    try {
      cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((c) => c.type === "page");
    } catch {
      // Edge démarre encore.
    }
  }
  if (!cible) throw new Error("Edge ne répond pas");
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, echec) => {
    ws.onopen = ok;
    ws.onerror = echec;
  });
  let numero = 0;
  const attentes = new Map();
  const envoyer = (method, params = {}) => new Promise((ok) => {
    const id = ++numero;
    attentes.set(id, ok);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const appels = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && attentes.has(d.id)) {
      attentes.get(d.id)(d.result ?? d.error);
      attentes.delete(d.id);
    } else if (d.method === "Fetch.requestPaused") {
      const { requestId, request } = d.params;
      const r = repondreALaBase(request.url, request.method, request.postData);
      appels.push(`${request.method} ${new URL(request.url).pathname} → ${r.code}`);
      void envoyer("Fetch.fulfillRequest", {
        requestId,
        responseCode: r.code,
        responseHeaders: [
          { name: "Content-Type", value: "application/json; charset=utf-8" },
          { name: "Access-Control-Allow-Origin", value: "*" },
          { name: "Access-Control-Allow-Headers", value: "*" },
          { name: "Access-Control-Allow-Methods", value: "GET,POST,PATCH,DELETE,OPTIONS" },
        ],
        body: Buffer.from(r.corps, "utf8").toString("base64"),
      });
    } else if (d.method === "Runtime.exceptionThrown") {
      erreursPage.push(d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text ?? "erreur");
    } else if (d.method === "Log.entryAdded" && d.params.entry.level === "error") {
      erreursPage.push(`${d.params.entry.text} ${d.params.entry.url ?? ""}`);
    }
  };
  const evaluer = async (expression) => (await envoyer("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
  const texte = () => evaluer(`document.body.innerText`);
  const attendreQue = async (expression, quoi, ms = 20000) => {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      if ((await evaluer(expression)) === true) return true;
      await attendre(250);
    }
    noter(false, `attente dépassée : ${quoi}`);
    // Pour comprendre : ce que la page montrait à ce moment-là, et une capture.
    console.log(`      page : ${await evaluer("location.pathname")} | ${String(await evaluer("document.body.innerText")).replace(/\s+/g, " ").slice(0, 260)}`);
    console.log(`      derniers appels : ${appels.slice(-6).join(" ; ")}`);
    const image = await envoyer("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(dossier, `attente-depassee-${constats.length}.png`), Buffer.from(image.data, "base64"));
    return false;
  };
  const voir = (morceau, ms) => attendreQue(`document.body.innerText.includes(${JSON.stringify(morceau)})`, `« ${morceau} »`, ms);
  /** Touche le premier bouton ou lien dont le texte contient le morceau donné. */
  const toucher = async (morceau) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll("button, a")].find((x) => !x.disabled && x.innerText.replace(/\\s+/g, " ").includes(${JSON.stringify(morceau)})); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `bouton introuvable : « ${morceau} »`);
    await attendre(350);
    return ok;
  };
  const choisir = async (cle) => {
    const ok = await evaluer(`(() => { const e = [...document.querySelectorAll('[role="radio"]')].find((x) => x.querySelector("span")?.innerText.trim() === ${JSON.stringify(cle)}); if (!e) return false; e.click(); return true; })()`);
    if (!ok) noter(false, `choix introuvable : ${cle}`);
    await attendre(200);
    return ok;
  };
  const capturer = async (nom, large = 390) => {
    await attendre(500);
    const hauteur = Math.min(7000, (await evaluer(`document.documentElement.scrollHeight`)) || 844);
    const image = await envoyer("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: large, height: hauteur, scale: 1 } });
    writeFileSync(join(dossier, `${nom}.png`), Buffer.from(image.data, "base64"));
  };
  const capturerEcran = async (nom) => {
    await attendre(400);
    const image = await envoyer("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(dossier, `${nom}.png`), Buffer.from(image.data, "base64"));
  };
  const ouvrir = async (chemin) => {
    await envoyer("Page.navigate", { url: `${site}${chemin}` });
    await attendre(1200);
  };
  /** Écrit dans la zone choisie (la n-ième qui correspond au sélecteur) comme au clavier. */
  const ecrireTexte = async (selecteur, valeur, rang = 0) => {
    const ok = await evaluer(`(() => { const e = document.querySelectorAll(${JSON.stringify(selecteur)})[${rang}]; if (!e) return false; e.focus(); return true; })()`);
    if (!ok) noter(false, `zone d'écriture introuvable : ${selecteur} n° ${rang + 1}`);
    await envoyer("Input.insertText", { text: valeur });
    await attendre(300);
  };
  /** Dans la carte d'une épreuve (titre exact), touche le bouton dont le texte contient « morceau », puis attend le passage. */
  const dansCarte = async (epreuve, morceau) => {
    const ok = await evaluer(`(() => {
      const h = [...document.querySelectorAll("h2")].find((x) => x.innerText.trim() === ${JSON.stringify(epreuve)});
      for (let e = h, n = 0; e && n < 6; e = e.parentElement, n++) {
        const b = [...e.querySelectorAll("button")].find((x) => !x.disabled && x.innerText.includes(${JSON.stringify(morceau)}));
        if (b) { b.click(); return true; }
      }
      return false;
    })()`);
    noter(ok === true, `${epreuve} : bouton « ${morceau} » trouvé`);
    await attendreQue(`location.pathname.startsWith("/langues/passage/")`, `ouverture de « ${epreuve} · ${morceau} »`);
  };

  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  await envoyer("Log.enable");
  await envoyer("Network.enable");
  // Le navigateur d'essai ne passe pas par le cache de l'application installable : chaque appel est vu.
  await envoyer("Network.setBypassServiceWorker", { bypass: true });
  await envoyer("Fetch.enable", { patterns: [{ urlPattern: "*supabase.co/*" }, { urlPattern: "*/api/langues/*" }] });
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

  // Session de démonstration : posée avant le premier affichage, dans ce navigateur d'essai seulement.
  await ouvrir("/hors-ligne");
  await evaluer(`localStorage.setItem("tv-session", ${JSON.stringify(JSON.stringify(SESSION))})`);

  // 1. Accueil de l'académie : le module de la destination (Canada) en premier.
  await ouvrir("/langues");
  await voir("Préparez votre test de langue");
  await voir("Pour votre projet : Canada");
  await voir("Ouvert");
  let t = await texte();
  noter(t.indexOf("Français pour le Canada") !== -1 && t.indexOf("Français pour le Canada") < t.indexOf("Allemand"), "accueil : le module du Canada passe avant les autres");
  noter(/TCF Canada\s*Ouvert/.test(t) && /TEF Canada\s*Ouvert/.test(t) && !/à venir|À venir/.test(t), "accueil : toutes les épreuves ouvertes, plus aucune « à venir »");
  noter(t.includes("Langues") && t.includes("Profil") && t.includes("Démarches"), "barre d'onglets : six onglets, dont « Langues »");
  await capturer("01-academie");
  await capturerEcran("02-academie-ecran");

  // 2. Page du TCF Canada.
  await toucher("TCF Canada");
  await voir("Comment il est noté");
  await voir("Commencer l'examen blanc");
  t = await texte();
  noter(t.includes("39 questions") && t.includes("60 minutes"), "TCF Canada, compréhension écrite : 39 questions, 60 minutes");
  noter(["Compréhension orale", "Compréhension écrite", "Expression écrite", "Expression orale"].every((e) => t.includes(e)) && !t.includes("À venir") && !t.includes("en préparation"), "les quatre épreuves du TCF Canada sont ouvertes, plus rien « à venir »");
  noter(t.includes("Exemples officiels d'épreuves du TCF") && t.includes("453 à 498"), "liens officiels et table NCLC affichés");
  await capturer("03-tcf-canada");

  // 3. Examen blanc complet de compréhension écrite : 39 questions.
  await dansCarte("Compréhension écrite", "Commencer l'examen blanc");
  await voir("Question 1 sur 39");
  t = await texte();
  noter(/59:\d\d|1:00:00/.test(t), "minuteur lancé sur 60 minutes");
  noter(!t.includes("La bonne réponse"), "aucune correction visible pendant l'examen");
  await capturer("04-examen-question-1");
  const sujetTcf = sujets.find((s) => s.examen === "TCF_CANADA" && s.epreuve === "CE");
  // Profil joué : tout juste jusqu'à la question 18, puis des erreurs, et deux questions laissées sans réponse.
  const fausses = new Set([19, 27, 28, 29, 32, 33, 34, 35, 36, 37]);
  const sansReponse = new Set([38, 39]);
  for (const q of sujetTcf.questions) {
    await voir(`Question ${q.ordre} sur 39`, 8000);
    if (!sansReponse.has(q.ordre)) await choisir(fausses.has(q.ordre) ? q.choix.find((c) => c.cle !== q.bonne).cle : q.bonne);
    if (q.ordre === 20) {
      await toucher("Toutes les questions");
      await capturer("05-examen-grille");
      await toucher("Toutes les questions");
    }
    if (q.ordre === 30) await capturer("06-examen-question-30");
    if (q.ordre < 39) await toucher("Suivante");
  }
  // Retour en arrière par la grille des questions, puis de nouveau jusqu'à la dernière.
  await toucher("Toutes les questions");
  await evaluer(`[...document.querySelectorAll('button[aria-label^="Question 19,"]')][0]?.click()`);
  await voir("Question 19 sur 39");
  await toucher("Suivante");
  await voir("Question 20 sur 39");
  for (let i = 20; i < 39; i++) await toucher("Suivante");
  await voir("Question 39 sur 39");
  await toucher("Terminer");
  await voir("Terminer l'examen blanc ?");
  t = await texte();
  noter(t.includes("Vous avez répondu à 37 questions sur 39") && t.includes("Les 2 questions sans réponse compteront comme fausses"), "confirmation : 37 réponses sur 39, 2 questions sans réponse annoncées");
  await capturer("07-examen-confirmation");
  await toucher("Terminer et voir ma correction");
  await voir("Votre résultat");
  await voir("Estimation de votre score");
  t = await texte();
  noter(/27\s*\/ 39 bonnes réponses/.test(t), "bilan : 27 bonnes réponses sur 39");
  noter(t.includes("2 sans réponse"), "bilan : 2 questions sans réponse");
  noter(t.includes("entre 425 et 485 sur 699"), "estimation en fourchette : entre 425 et 485 sur 699");
  noter(t.includes("Niveau B2") && t.includes("NCLC 6 à 7"), "niveau CECRL (B2) et NCLC (6 à 7) d'après la table officielle");
  noter(t.includes("Le niveau NCLC 7 est dans votre fourchette, sans être assuré"), "objectif NCLC 7 situé par rapport à la fourchette");
  noter(t.includes("pas un score officiel"), "mention « estimation, pas un score officiel »");
  noter(t.includes("Mes erreurs (12)"), "correction : 12 erreurs listées");
  await capturer("08-bilan-examen");
  await toucher("Question 19");
  await voir("Pourquoi les autres réponses sont fausses");
  t = await texte();
  noter(t.includes("Votre réponse.") && t.includes("La bonne réponse : B"), "correction d'une erreur : bonne réponse et explication de chaque autre choix");
  await capturer("09-correction-question-19");

  // 4. Révision des erreurs : les questions ratées reviennent.
  await toucher("Revoir mes erreurs maintenant");
  await voir("Révision des erreurs");
  await voir("1 sur 12");
  const q19 = sujetTcf.questions.find((q) => q.ordre === 19);
  t = await texte();
  noter(t.includes(q19.enonce), "révision : la première erreur (question 19) revient");
  await choisir(q19.bonne);
  await toucher("Valider ma réponse");
  await voir("Bonne réponse");
  await capturer("10-revision");
  await toucher("Arrêter ici et voir mon bilan");
  await voir("Votre résultat");
  noter(/1\s*\/ 12 bonnes réponses/.test(await texte()), "bilan de révision : 1 bonne réponse sur 12, sans score d'examen");
  noter(regles.tv_lg_catalogue().epreuves.find((e) => e.examen === "TCF_CANADA" && e.epreuve === "CE").erreurs === 11, "après la révision : il reste 11 erreurs à revoir");

  // 5. Allemand : entraînement corrigé, Teil 1.
  await ouvrir("/langues/goethe-a1");
  await voir("Goethe-Zertifikat A1 : Start Deutsch 1");
  await voir("Teil 1");
  await capturer("11-goethe-a1");
  await dansCarte("Lesen (compréhension écrite)", "Teil 1");
  await voir("1 sur 5");
  const sujetGoethe = sujets.find((s) => s.examen === "GOETHE_A1" && s.epreuve === "LESEN");
  await choisir("R");
  await toucher("Valider ma réponse");
  await voir("Ce n'est pas la bonne réponse");
  t = await texte();
  noter(t.includes("La bonne réponse : F (Falsch)") && t.includes("Pourquoi l'autre réponse est fausse") && t.includes("seit zwei Wochen"), "allemand : correction immédiate, avec l'explication du mauvais choix");
  await capturer("12-entrainement-allemand");
  for (const q of sujetGoethe.questions.filter((x) => x.partie === 1).slice(1)) {
    await toucher("Question suivante");
    await voir(`${q.ordre} sur 5`);
    await choisir(q.bonne);
    await toucher("Valider ma réponse");
    await voir("Bonne réponse");
  }
  await toucher("Voir mon bilan");
  await voir("Votre résultat");
  t = await texte();
  noter(/4\s*\/ 5 bonnes réponses/.test(t) && t.includes("Un entraînement ne donne pas de score d'examen"), "bilan d'entraînement : 4 sur 5, pas de score d'examen");
  await capturer("13-bilan-entrainement");

  // 6. Allemand : examen blanc dont le temps s'écoule (durée raccourcie à 12 secondes pour l'essai).
  reglages.secondesExamen = 12;
  await ouvrir("/langues/goethe-a1");
  await voir("Commencer l'examen blanc");
  await dansCarte("Lesen (compréhension écrite)", "Commencer l'examen blanc");
  await voir("Question 1 sur 15");
  for (const q of sujetGoethe.questions.slice(0, 3)) {
    await choisir(q.bonne);
    await toucher("Suivante");
  }
  await voir("Votre résultat", 30000);
  t = await texte();
  noter(/3\s*\/ 15 bonnes réponses/.test(t) && t.includes("12 sans réponse"), "temps écoulé : l'examen se termine seul, 3 bonnes réponses sur 15, 12 sans réponse");
  noter(t.includes("entre 3,3 et 6,6 points sur 24,9") && t.includes("en dessous du seuil de réussite du niveau A1"), "estimation Goethe en points : entre 3,3 et 6,6 sur 24,9, sous le seuil");
  await capturer("14-temps-ecoule");
  reglages.secondesExamen = null;

  // 6 bis. Écoute (TCF Canada, compréhension orale) : une seule écoute, puis la transcription après la réponse.
  await ouvrir("/langues/tcf-canada");
  await voir("Compréhension orale");
  await voir("Commencer l'examen blanc");
  await dansCarte("Compréhension orale", "Questions 1 à 10");
  await voir("Écouter (une seule écoute)");
  t = await texte();
  noter(!t.includes("Lire la transcription"), "écoute : pas de transcription avant la réponse");
  await toucher("Écouter (une seule écoute)");
  await voir("Écoute terminée", 20000);
  noter(appelsRelais.includes("audio"), "écoute : l'enregistrement est demandé au relais");
  await capturer("18-ecoute");
  const sujetCo = sujets.find((s) => s.examen === "TCF_CANADA" && s.epreuve === "CO");
  await choisir(sujetCo.questions[0].bonne);
  await toucher("Valider ma réponse");
  await voir("Bonne réponse");
  await voir("Lire la transcription");
  await toucher("Lire la transcription");
  t = await texte();
  noter(t.includes(sujetCo.textes[0].audio.repliques[0].texte.slice(0, 30)) && t.includes("Réécouter"), "écoute : après la réponse, la transcription s'ouvre et on peut réécouter");
  await capturer("19-ecoute-corrigee");

  // 6 ter. Écrit (TCF Canada, tâche 1) : compte des mots, texte gardé, correction sur la grille officielle.
  const ficheEE = ficheDe("TCF_CANADA", "EE");
  await ouvrir("/langues/tcf-canada");
  await voir("Expression écrite");
  await dansCarte("Expression écrite", "Tâche 1");
  await voir("demandé : 60 à 120");
  const copie = "Chers collègues, je suis arrivé à Montréal il y a un an et je voudrais fêter cela avec vous. Je vous invite vendredi prochain à midi, dans la salle de pause, pour un repas camerounais. Je préparerai du ndolé et des beignets. Dites-moi avant mercredi si vous venez, et si vous avez des allergies. Merci pour votre accueil pendant cette année, et à vendredi !";
  await ecrireTexte("textarea", copie);
  t = await texte();
  noter(/\b6\d mots|\b7\d mots/.test(t), "écrit : le nombre de mots est compté pendant l'écriture");
  await voir("Texte gardé", 10000);
  noter(appelsEcrire.length > 0, "écrit : le texte est gardé dans la base au fil de l'écriture");
  await toucher("Envoyer à la correction");
  await voir("Corrigé par", 20000);
  t = await texte();
  noter(t.includes("11 sur 20") && t.includes(ficheEE.criteres[0].nom) && t.includes("je suis allé") && t.includes("version améliorée"), "écrit : correction affichée (note sur 20, grille officielle, erreurs corrigées, version améliorée)");
  await capturer("20-ecrit-corrige");

  // 6 quater. Oral en échange (TCF Canada, tâche 2) : préparation, première phrase de l'examinateur, réponse, fin, correction.
  await ouvrir("/langues/tcf-canada");
  await voir("Expression orale");
  await dansCarte("Expression orale", "Tâche 2");
  await toucher("Commencer la préparation");
  await voir("Préparation :");
  await toucher("Je suis prêt, commencer l'échange");
  const ouverture = sujets.find((s) => s.examen === "TCF_CANADA" && s.epreuve === "EO").taches.find((k) => k.partie === 2).examinateur.ouverture;
  await voir(ouverture.slice(0, 25), 15000);
  await toucher("Parler");
  await voir("J'ai fini ma phrase", 8000);
  await attendre(2500);
  await toucher("J'ai fini ma phrase");
  await voir("nous sommes ouverts du lundi au samedi", 15000);
  t = await texte();
  noter(t.includes("je voudrais connaître les horaires"), "oral : la phrase de la personne (micro) puis la réponse de l'examinateur s'affichent");
  await capturer("21-oral-echange");
  await toucher("Terminer l'échange");
  await voir("Merci de votre appel", 15000);
  await toucher("Envoyer à la correction");
  await voir("Corrigé par", 20000);
  await capturer("22-oral-corrige");
  noter(appelsRelais.filter((a) => a === "examinateur").length >= 3 && appelsRelais.includes("corriger"), "oral : échange (ouverture, réponse, conclusion) puis correction par le relais");

  // 6 quinquies. Formulaire du Goethe A1 (Schreiben, Teil 1).
  await ouvrir("/langues/goethe-a1");
  await voir("Schreiben (expression écrite)");
  await dansCarte("Schreiben (expression écrite)", "Teil 1");
  const champs = sujets.find((s) => s.examen === "GOETHE_A1" && s.epreuve === "SCHREIBEN").taches[0].formulaire;
  await voir(champs[0].champ);
  for (const [i, c] of champs.entries()) await ecrireTexte("label input.champ", c.attendu[0], i);
  await toucher("Envoyer à la correction");
  await voir("Informations du formulaire", 20000);
  t = await texte();
  noter(champs.every((c) => t.includes(c.champ)), "écrit A1 : le formulaire est corrigé case par case");
  await capturer("23-formulaire");

  // 6 sexies. Examen blanc d'expression écrite (TCF Canada) : 3 tâches, fin, corrections automatiques, note estimée.
  await ouvrir("/langues/tcf-canada");
  await voir("Expression écrite");
  await dansCarte("Expression écrite", "Commencer l'examen blanc");
  for (let i = 0; i < 3; i++) {
    await voir(`Tâche ${i + 1}`);
    await ecrireTexte("textarea", `${copie} ${"Merci beaucoup. ".repeat(i * 20)}`);
    if (i < 2) await toucher("Tâche suivante");
  }
  await toucher("Terminer l'épreuve");
  await toucher("Terminer et corriger");
  await voir("Estimation de votre résultat", 40000);
  t = await texte();
  noter(t.includes("environ 11 sur 20") && t.includes("Niveau B2") && t.includes("NCLC 7"), "examen blanc d'écrit : 3 tâches corrigées, note estimée 11 sur 20, B2, NCLC 7 (table officielle)");
  noter(appelsRelais.filter((a) => a === "corriger").length >= 6, "examen blanc d'écrit : les 3 tâches partent à la correction");
  await capturer("24-examen-ecrit");

  // 7. Essai terminé : entraînement limité, examen blanc réservé aux abonnés.
  reglages.acces = "EXPIRE";
  await ouvrir("/langues");
  await voir("Votre essai est terminé");
  await voir("questions par jour");
  t = await texte();
  noter(t.includes("10 questions par jour") && t.includes("Les examens blancs minutés sont réservés à la formule Complet"), "essai terminé : 10 questions par jour, examens blancs réservés à la formule Complet");
  await capturer("15-essai-termine");
  await ouvrir("/langues/tcf-canada");
  await voir("Réservé à la formule Complet");
  await capturer("16-tcf-essai-termine");
  reglages.acces = "ESSAI";

  // 8. Barre d'onglets sur un petit téléphone (360 points de large).
  await envoyer("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  await ouvrir("/langues");
  await voir("Préparez votre test de langue");
  const onglets = await evaluer(`JSON.stringify([...document.querySelectorAll('nav[aria-label="Onglets"] a')].map((a) => { const s = a.lastElementChild; const r = s.getBoundingClientRect(); return [s.innerText, Math.round(r.left), Math.round(r.right)]; }))`);
  const places = JSON.parse(onglets || "[]");
  const chevauche = places.some((o, i) => i > 0 && o[1] < places[i - 1][2]);
  noter(places.length === 6 && !chevauche && places.at(-1)[2] <= 360, `petit téléphone (360) : six noms d'onglets entiers, sans chevauchement (${places.map((o) => o[0]).join(", ")})`);
  await capturerEcran("17-onglets-360");

  writeFileSync(join(dossier, "appels.txt"), appels.join("\n"));
  // On demande d'abord à Edge de se fermer lui-même : il arrête ainsi tous ses processus.
  await Promise.race([envoyer("Browser.close"), attendre(2000)]);
  ws.close();
} finally {
  // Edge lance plusieurs processus, et certains survivent à l'arrêt du premier (constaté le 16/11 : le service
  // de stockage gardait le profil ouvert). On arrête donc aussi tout Edge lancé sur CE profil, reconnu à son nom.
  const nomProfil = basename(profil);
  const arreterEdge = () => {
    if (process.platform !== "win32") return edge.kill();
    if (edge.pid) spawnSync("taskkill", ["/PID", String(edge.pid), "/T", "/F"], { stdio: "ignore" });
    if (/^[A-Za-z0-9-]+$/.test(nomProfil)) {
      spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -like '*${nomProfil}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: "ignore" });
    }
  };
  // Le profil est supprimé dès qu'Edge a tout lâché : on insiste une vingtaine de secondes au plus.
  let raison = "";
  for (let essai = 0; essai < 10 && existsSync(profil); essai++) {
    arreterEdge();
    await attendre(1000);
    try {
      rmSync(profil, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 });
    } catch (e) {
      raison = e instanceof Error ? e.message : String(e);
    }
  }
  if (existsSync(profil)) console.log(`Profil d'essai non supprimé, à retirer à la main : ${profil} (${raison})`);
}

if (erreursPage.length) console.log(`Erreurs vues dans la page :\n${[...new Set(erreursPage)].join("\n")}`);
const echecs = constats.filter((c) => c.startsWith("ÉCHEC")).length;
console.log(`\n${constats.length - echecs} constats bons sur ${constats.length}.`);
process.exitCode = echecs ? 1 : 0;

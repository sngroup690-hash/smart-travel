// Les modèles de CV de Smart Design (smart-book, src/lib/smart-design/cv.ts), branchés sur Smart TRAVEL (19/11/2026).
// Une page A4 (1240 × 1754 px, soit A4 à 150 points par pouce) en HTML, du vrai texte (lisible par les logiciels de tri).
// Recopie fidèle des 10 mises en page ; seuls changent : les titres de rubrique dans la langue du CV, et les polices.
// Si une mise en page change dans Smart Design, la recopier ici.

/** Ce que les mises en page lisent (nom = titre, poste = sousTitre, profil = citation). */
export type Contenu = { titre: string; sousTitre: string; citation: string; photo: string; cadrage: number; cv?: CvDonnees };
export type Palette = { acc: string };
import type { Cv as CvTravel } from "./cv";
export type Libelles = { profil: string; experiences: string; formations: string; competences: string; langues: string; interets: string; contact: string };

export const A4 = { l: 1240, h: 1754 };

export type Experience = { periode: string; poste: string; employeur: string; details: string };
export type Diplome = { periode: string; diplome: string; ecole: string };
export type CvDonnees = {
  style: number; // 0 à 3
  email: string; tel: string; adresse: string; lien: string;
  experiences: Experience[]; formations: Diplome[]; competences: string[]; langues: string[]; interets: string[];
};

// 16/11 : 6 mises en page de plus (Frank : « partout la photo est dans un rond, il faut des modèles différents »),
// chacune avec sa propre forme de photo (colonne, arche, aucune, carré décalé, hexagone, grand portrait).
export const STYLES_CV = ["Barre latérale", "Bandeau", "Épuré", "Moderne", "Photo en colonne", "Arche", "Classique", "Carré décalé", "Hexagone", "Grand portrait"];

export const CV_VIDE: CvDonnees = {
  style: 0, email: "", tel: "", adresse: "", lien: "",
  experiences: [{ periode: "", poste: "", employeur: "", details: "" }], formations: [{ periode: "", diplome: "", ecole: "" }],
  competences: ["", "", ""], langues: ["", ""], interets: [""],
};

const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function rvb(h: string) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function melange(a: string, b: string, t: number) {
  const x = rvb(a), y = rvb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
const lum = (h: string) => { const [r, g, b] = rvb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const pleins = (l?: string[]) => (l ?? []).map((x) => x.trim()).filter(Boolean);

export const CSS_CV = `.cv{position:relative;overflow:hidden;background:#fff;color:#1d2321;font-family:SDJakarta,Arial,sans-serif;line-height:1.35;-webkit-font-smoothing:antialiased;text-align:left}
.cv *{box-sizing:border-box;margin:0;padding:0;border:0}
.cv img{display:block;max-width:none}.cv svg{display:block;flex:none}
.cv-h{font:800 .82em/1.1 SDJakarta;letter-spacing:.22em;text-transform:uppercase;color:var(--cva);display:flex;align-items:center;gap:.6em;margin:0 0 .75em}
.cv-h::after{content:"";flex:1;height:2px;background:var(--cvl)}
.cv-x{margin:0 0 1.05em;break-inside:avoid}
.cv-xt{display:flex;justify-content:space-between;gap:1em;align-items:baseline}
.cv-xp{font:800 1.04em/1.25 SDJakarta;color:#111614}
.cv-xd{flex:none;font:700 .74em/1.2 SDJakarta;letter-spacing:.08em;text-transform:uppercase;color:var(--cva);white-space:nowrap}
.cv-xe{font:600 .86em/1.3 SDJakarta;color:#5b6461;margin-top:.15em}
.cv-xx{font:400 .86em/1.5 SDJakarta;color:#39413e;margin-top:.35em}
.cv-pr{font:400 .92em/1.6 SDJakarta;color:#39413e}
.cv-li{display:flex;align-items:flex-start;gap:.55em;font:600 .86em/1.35 SDJakarta;margin:0 0 .55em}
.cv-li i{flex:none;width:.5em;height:.5em;border-radius:50%;background:var(--cva);margin-top:.42em}
.cv-pi{display:inline-block;border-radius:999px;padding:.35em .85em;margin:0 .45em .5em 0;font:700 .78em/1.2 SDJakarta;background:var(--cvp);color:var(--cvf)}
.cv-co{display:flex;align-items:center;gap:.65em;font:600 .82em/1.3 SDJakarta;margin:0 0 .6em;overflow-wrap:anywhere}
.cv-co span:first-child{flex:none;width:1.9em;height:1.9em;border-radius:50%;display:flex;align-items:center;justify-content:center}`;

const ic = {
  email: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>`,
  tel: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>`,
  adresse: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>`,
  lien: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
};

/** La photo ronde, ou les initiales si le client n'en a pas mis. */
function portrait(c: Contenu, taille: number, fond: string, texte: string, bord: string) {
  const ini = c.titre.trim().split(/\s+/).slice(0, 2).map((m) => m[0] ?? "").join("").toLocaleUpperCase("fr") || "CV";
  const dedans = c.photo
    ? `<img alt="" src="${esc(c.photo)}" style="width:100%;height:100%;object-fit:cover;object-position:center ${c.cadrage}%">`
    : `<span style="font:italic 400 ${Math.round(taille * 0.42)}px/1 SDSerif;color:${texte}">${esc(ini)}</span>`;
  return `<div style="flex:none;width:${taille}px;height:${taille}px;border-radius:50%;overflow:hidden;background:${fond};display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 ${Math.round(taille / 26)}px ${bord}">${dedans}</div>`;
}

/** La photo dans une forme donnée (ou les initiales). Le cadre coupe la photo : elle se recadre dedans (zoom, glisser). */
function photoForme(c: Contenu, l: number, h: number, forme: "carre" | "arche" | "rect" | "hexa", fond: string, texte: string, ombre = "") {
  const ini = c.titre.trim().split(/\s+/).slice(0, 2).map((m) => m[0] ?? "").join("").toLocaleUpperCase("fr") || "CV";
  const dedans = c.photo
    ? `<img alt="" src="${esc(c.photo)}" style="width:100%;height:100%;object-fit:cover;object-position:center ${c.cadrage}%">`
    : `<span style="font:italic 400 ${Math.round(Math.min(l, h) * 0.38)}px/1 SDSerif;color:${texte}">${esc(ini)}</span>`;
  const rayon = forme === "carre" ? "18px" : forme === "arche" ? `${Math.round(l / 2)}px ${Math.round(l / 2)}px 14px 14px` : "0";
  const coupe = forme === "hexa" ? "clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);" : "";
  return `<div style="flex:none;width:${l}px;height:${h}px;border-radius:${rayon};overflow:hidden;background:${fond};display:flex;align-items:center;justify-content:center;${coupe}${ombre}">${dedans}</div>`;
}

/** Le CV complet, à la taille A4. */
export function htmlCv(c: Contenu, P: Palette, L: Libelles): string {
  const cv: CvDonnees = { ...CV_VIDE, ...(c.cv ?? {}) };
  // la couleur du client, assez foncée pour être lue sur du blanc
  const acc = lum(P.acc) > 0.55 ? melange(P.acc, "#000000", 0.38) : P.acc;
  const sombre = melange(acc, "#06100c", 0.68);
  const vars = `--cva:${acc};--cvl:${melange(acc, "#ffffff", 0.8)};--cvp:${melange(acc, "#ffffff", 0.86)};--cvf:${melange(acc, "#000000", 0.35)}`;
  const nom = esc(c.titre.trim() || "Prénom Nom");
  const poste = esc(c.sousTitre.trim());
  const profil = c.citation.trim();
  const exps = cv.experiences.filter((e) => e.poste.trim() || e.employeur.trim() || e.details.trim());
  const forms = cv.formations.filter((f) => f.diplome.trim() || f.ecole.trim());
  const comp = pleins(cv.competences), langues = pleins(cv.langues), interets = pleins(cv.interets);
  const contacts = (["tel", "email", "adresse", "lien"] as const).filter((k) => cv[k].trim()).map((k) => [k, cv[k].trim()] as const);

  const h = (t: string) => `<div class="cv-h">${t}</div>`;
  const blocExp = exps.length ? `<div style="margin-bottom:1.4em">${h(L.experiences)}${exps.map((e) => `<div class="cv-x"><div class="cv-xt"><span class="cv-xp">${esc(e.poste)}</span><span class="cv-xd">${esc(e.periode)}</span></div>${e.employeur.trim() ? `<div class="cv-xe">${esc(e.employeur)}</div>` : ""}${e.details.trim() ? `<div class="cv-xx">${esc(e.details)}</div>` : ""}</div>`).join("")}</div>` : "";
  const blocForm = forms.length ? `<div style="margin-bottom:1.4em">${h(L.formations)}${forms.map((f) => `<div class="cv-x"><div class="cv-xt"><span class="cv-xp" style="font-size:.96em">${esc(f.diplome)}</span><span class="cv-xd">${esc(f.periode)}</span></div>${f.ecole.trim() ? `<div class="cv-xe">${esc(f.ecole)}</div>` : ""}</div>`).join("")}</div>` : "";
  const blocProfil = profil ? `<div style="margin-bottom:1.4em">${h(L.profil)}<div class="cv-pr">${esc(profil)}</div></div>` : "";
  const liste = (titre: string, l: string[], pastilles = false) => (l.length ? `<div style="margin-bottom:1.4em">${h(titre)}${pastilles ? `<div>${l.map((x) => `<span class="cv-pi">${esc(x)}</span>`).join("")}</div>` : l.map((x) => `<div class="cv-li"><i></i><span>${esc(x)}</span></div>`).join("")}</div>` : "");
  const blocContacts = (fondIc: string, coulIc: string, coulTexte: string) => (contacts.length ? `<div style="margin-bottom:1.4em">${h(L.contact)}${contacts.map(([k, v]) => `<div class="cv-co" style="color:${coulTexte}"><span style="background:${fondIc};color:${coulIc}">${ic[k]}</span><span>${esc(v)}</span></div>`).join("")}</div>` : "");
  // colonne qui rétrécit son texte si le client écrit beaucoup (data-max = la hauteur disponible)
  const col = (contenu: string, hauteur: number, taille: number, style = "") => `<div data-max="${hauteur}" style="font-size:${taille}px;${style}">${contenu}</div>`;
  const racine = (corps: string) => `<div class="cv" style="width:${A4.l}px;height:${A4.h}px;${vars}">${corps}</div>`;

  const style = Math.max(0, Math.min(STYLES_CV.length - 1, Math.round(cv.style || 0)));
  const clair = melange(acc, "#ffffff", 0.9), tresClair = melange(acc, "#ffffff", 0.95);

  // ——— 4. Photo en colonne : la photo en rectangle tout en haut d'une colonne foncée, le parcours à droite
  if (style === 4) {
    return racine(`<div style="position:absolute;left:0;top:0;bottom:0;width:460px;background:${sombre};--cva:${melange(acc, "#ffffff", 0.55)};--cvl:rgba(255,255,255,.18);color:#fff">
${photoForme(c, 460, 560, "rect", melange(acc, "#ffffff", 0.2), "#fff")}
<div style="padding:46px 50px 0">${col(`${blocContacts("rgba(255,255,255,.12)", "#fff", "rgba(255,255,255,.92)")}${liste(L.competences, comp)}${liste(L.langues, langues)}${liste(L.interets, interets)}`, 1080, 25)}</div></div>
<div style="position:absolute;left:460px;right:0;top:0;bottom:0;padding:100px 80px 60px 76px">
<div style="font:800 80px/1 SDJakarta;letter-spacing:-.025em;text-transform:uppercase;color:#0f1513" data-max="170">${nom}</div>
${poste ? `<div style="margin-top:20px;font:800 24px/1.2 SDJakarta;letter-spacing:.24em;text-transform:uppercase;color:${acc}">${poste}</div>` : ""}
<div style="height:3px;background:${acc};margin:38px 0 50px;width:100%"></div>
${col(`${blocProfil}${blocExp}${blocForm}`, 1300, 28)}</div>`);
  }

  // ——— 5. Arche : fond crème, photo en arche à gauche du nom, deux colonnes en dessous
  if (style === 5) {
    return racine(`<div style="position:absolute;inset:0;background:${tresClair}"></div>
<div style="position:absolute;left:90px;top:90px;display:flex;align-items:flex-end;gap:56px;right:90px">
${photoForme(c, 290, 370, "arche", melange(acc, "#ffffff", 0.6), "#fff", `box-shadow:0 0 0 10px #fff,0 0 0 12px ${melange(acc, "#ffffff", 0.6)}`)}
<div style="flex:1;min-width:0;padding-bottom:16px"><div style="font:italic 400 96px/.95 SDSerif;color:#111614" data-max="200">${nom}</div>
${poste ? `<div style="margin-top:20px;font:800 23px/1.2 SDJakarta;letter-spacing:.26em;text-transform:uppercase;color:${acc}">${poste}</div>` : ""}</div></div>
<div style="position:absolute;left:90px;right:90px;top:540px;bottom:60px;display:grid;grid-template-columns:1.55fr 1fr;gap:64px;align-items:start">
${col(`${blocProfil}${blocExp}`, 1140, 28)}
${col(`${blocContacts(acc, "#fff", "#2a312e")}${blocForm}${liste(L.competences, comp, true)}${liste(L.langues, langues)}${liste(L.interets, interets)}`, 1140, 26, `background:#fff;border-radius:22px;padding:34px 30px`)}</div>`);
  }

  // ——— 6. Classique : sans photo, sobre (lu facilement par les logiciels de recrutement), titres de rubrique à gauche
  if (style === 6) {
    const rubrique = (titre: string, corps: string) => (corps ? `<div style="display:grid;grid-template-columns:230px minmax(0,1fr);gap:40px;padding:26px 0;border-top:1.5px solid ${melange(acc, "#ffffff", 0.7)}"><div style="font:800 .8em/1.3 SDJakarta;letter-spacing:.2em;text-transform:uppercase;color:${acc};padding-top:.2em">${titre}</div><div>${corps}</div></div>` : "");
    const sansTitre = (bloc: string) => bloc.replace(/<div class="cv-h">[^<]*<\/div>/, "");
    const ligneContacts = contacts.map(([, v]) => esc(v)).join(`<span style="color:${acc};margin:0 12px">•</span>`);
    return racine(`<div style="position:absolute;left:110px;right:110px;top:100px;bottom:60px">
<div style="font:400 82px/1 SDSerif;color:#111614;letter-spacing:-.01em" data-max="170">${nom}</div>
${poste ? `<div style="margin-top:16px;font:700 26px/1.2 SDJakarta;color:${acc}">${poste}</div>` : ""}
${ligneContacts ? `<div style="margin-top:22px;font:500 21px/1.4 SDJakarta;color:#39413e">${ligneContacts}</div>` : ""}
<div style="height:40px"></div>
${col(`${rubrique(L.profil, profil ? `<div class="cv-pr">${esc(profil)}</div>` : "")}${rubrique(L.experiences, sansTitre(blocExp))}${rubrique(L.formations, sansTitre(blocForm))}${rubrique(L.competences, comp.length ? `<div>${comp.map((x) => `<span class="cv-pi">${esc(x)}</span>`).join("")}</div>` : "")}${rubrique(L.langues, langues.map((x) => `<div class="cv-li"><i></i><span>${esc(x)}</span></div>`).join(""))}${rubrique(L.interets, interets.map((x) => esc(x)).join(" · "))}`, 1340, 27)}</div>`);
  }

  // ——— 7. Carré décalé : photo carrée à droite avec un carré de couleur décalé derrière, le nom à gauche
  if (style === 7) {
    return racine(`<div style="position:absolute;left:0;right:0;top:0;height:16px;background:${acc}"></div>
<div style="position:absolute;right:110px;top:110px;width:300px;height:300px;background:${acc};transform:translate(22px,22px)"></div>
<div style="position:absolute;right:110px;top:110px">${photoForme(c, 300, 300, "carre", clair, acc)}</div>
<div style="position:absolute;left:90px;right:470px;top:130px">
<div style="font:800 86px/.98 SDJakarta;letter-spacing:-.03em;color:#0f1513" data-max="190">${nom}</div>
${poste ? `<div style="margin-top:22px;display:inline-block;background:${acc};color:#fff;padding:10px 22px;font:800 22px/1.2 SDJakarta;letter-spacing:.16em;text-transform:uppercase">${poste}</div>` : ""}</div>
<div style="position:absolute;left:90px;right:90px;top:500px;bottom:60px;display:grid;grid-template-columns:1fr 1.55fr;gap:60px;align-items:start">
${col(`${blocContacts(clair, acc, "#2a312e")}${liste(L.competences, comp)}${liste(L.langues, langues)}${liste(L.interets, interets)}`, 1180, 26)}
${col(`${blocProfil}${blocExp}${blocForm}`, 1180, 28, `border-left:3px solid ${acc};padding-left:50px`)}</div>`);
  }

  // ——— 8. Hexagone : bandeau foncé, photo en hexagone au centre qui déborde, le nom centré dessous
  if (style === 8) {
    return racine(`<div style="position:absolute;left:0;right:0;top:0;height:300px;background:linear-gradient(120deg,${sombre},${melange(acc, "#06100c", 0.4)})"></div>
<div style="position:absolute;left:50%;top:150px;transform:translateX(-50%)">${photoForme(c, 300, 270, "hexa", clair, acc)}</div>
<div style="position:absolute;left:100px;right:100px;top:450px;text-align:center">
<div style="font:800 70px/1 SDJakarta;letter-spacing:-.02em;text-transform:uppercase;color:#0f1513" data-max="150">${nom}</div>
${poste ? `<div style="margin-top:14px;font:600 26px/1.2 SDJakarta;color:${acc}">${poste}</div>` : ""}</div>
<div style="position:absolute;left:90px;right:90px;top:640px;bottom:60px;display:grid;grid-template-columns:1.5fr 1fr;gap:64px;align-items:start">
${col(`${blocProfil}${blocExp}`, 1040, 27)}
${col(`${blocContacts(acc, "#fff", "#2a312e")}${blocForm}${liste(L.competences, comp, true)}${liste(L.langues, langues)}`, 1040, 25, `background:${tresClair};border-radius:20px;padding:32px 28px`)}</div>`);
  }

  // ——— 9. Grand portrait : la photo en grand en haut, le nom posé dessus, le parcours en dessous
  if (style === 9) {
    return racine(`<div style="position:absolute;left:0;right:0;top:0;height:640px">${photoForme(c, 1240, 640, "rect", sombre, "#fff")}</div>
<div style="position:absolute;left:0;right:0;top:340px;height:300px;background:linear-gradient(180deg,transparent,rgba(5,10,8,.86))"></div>
<div style="position:absolute;left:90px;right:90px;top:470px">
<div style="font:800 78px/1 SDJakarta;letter-spacing:-.02em;text-transform:uppercase;color:#fff" data-max="160">${nom}</div>
${poste ? `<div style="margin-top:12px;font:700 25px/1.2 SDJakarta;letter-spacing:.2em;text-transform:uppercase;color:${melange(acc, "#ffffff", 0.45)}">${poste}</div>` : ""}</div>
<div style="position:absolute;left:0;right:0;top:640px;height:10px;background:${acc}"></div>
<div style="position:absolute;left:90px;right:90px;top:720px;bottom:60px;display:grid;grid-template-columns:1.55fr 1fr;gap:64px;align-items:start">
${col(`${blocProfil}${blocExp}`, 960, 26)}
${col(`${blocContacts(clair, acc, "#2a312e")}${blocForm}${liste(L.competences, comp, true)}${liste(L.langues, langues)}`, 960, 24)}</div>`);
  }

  // ——— 0. Barre latérale foncée à gauche (photo, contacts, compétences, langues), le parcours à droite
  if (style === 0) {
    const gauche = `${blocContacts("rgba(255,255,255,.12)", "#fff", "rgba(255,255,255,.92)")}${liste(L.competences, comp)}${liste(L.langues, langues)}${liste(L.interets, interets)}`;
    return racine(`<div style="position:absolute;left:0;top:0;bottom:0;width:440px;background:${sombre};color:#fff;padding:90px 52px 60px;--cva:${melange(acc, "#ffffff", 0.55)};--cvl:rgba(255,255,255,.18)">
<div style="display:flex;justify-content:center;margin-bottom:64px">${portrait(c, 250, melange(acc, "#ffffff", 0.2), "#fff", "rgba(255,255,255,.22)")}</div>
${col(`<div style="color:#fff">${gauche.replace(/class="cv-li"/g, 'class="cv-li" style="color:rgba(255,255,255,.92)"')}</div>`, 1180, 27)}</div>
<div style="position:absolute;left:440px;right:0;top:0;bottom:0;padding:96px 80px 60px 74px">
<div style="font:800 76px/1.02 SDJakarta;letter-spacing:-.02em;text-transform:uppercase;color:#0f1513" data-max="170">${nom}</div>
${poste ? `<div style="margin-top:18px;font:italic 400 44px/1.15 SDSerif;color:${acc}">${poste}</div>` : ""}
<div style="width:120px;height:6px;border-radius:3px;background:${acc};margin:34px 0 54px"></div>
${col(`${blocProfil}${blocExp}${blocForm}`, 1290, 28)}</div>`);
  }

  // ——— 1. Bandeau de couleur en haut avec la photo, deux colonnes en dessous
  if (style === 1) {
    return racine(`<div style="position:absolute;left:0;right:0;top:0;height:400px;background:linear-gradient(120deg,${sombre} 0%,${melange(acc, "#06100c", 0.35)} 100%)"></div>
<div style="position:absolute;left:0;right:0;top:0;height:400px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 120px)"></div>
<div style="position:absolute;left:90px;right:90px;top:92px;display:flex;align-items:center;gap:56px">
${portrait(c, 230, melange(acc, "#ffffff", 0.25), "#fff", "rgba(255,255,255,.9)")}
<div style="min-width:0;flex:1"><div style="font:800 72px/1.02 SDJakarta;letter-spacing:-.02em;text-transform:uppercase;color:#fff" data-max="150">${nom}</div>
${poste ? `<div style="margin-top:16px;display:inline-block;background:#fff;color:${sombre};border-radius:999px;padding:12px 26px;font:800 22px/1.1 SDJakarta;letter-spacing:.16em;text-transform:uppercase">${poste}</div>` : ""}</div></div>
<div style="position:absolute;left:90px;right:90px;top:470px;bottom:60px;display:grid;grid-template-columns:1.55fr 1fr;gap:64px;align-items:start">
${col(`${blocProfil}${blocExp}`, 1220, 28)}
${col(`${blocContacts(melange(acc, "#ffffff", 0.86), acc, "#2a312e")}${liste(L.competences, comp, true)}${blocForm}${liste(L.langues, langues)}${liste(L.interets, interets)}`, 1220, 26, `border-left:2px solid ${melange(acc, "#ffffff", 0.8)};padding-left:48px`)}</div>`);
  }

  // ——— 2. Épuré : nom centré en italique, filets fins, une colonne large et une colonne étroite
  if (style === 2) {
    const ligneContacts = contacts.map(([k, v]) => `<span style="display:inline-flex;align-items:center;gap:8px;color:#3a423f"><span style="color:${acc}">${ic[k]}</span>${esc(v)}</span>`).join(`<span style="color:${melange(acc, "#ffffff", 0.5)}">·</span>`);
    return racine(`<div style="position:absolute;left:0;right:0;top:0;height:14px;background:${acc}"></div>
<div style="position:absolute;left:100px;right:100px;top:96px;text-align:center;display:flex;flex-direction:column;align-items:center">
${portrait(c, 190, melange(acc, "#ffffff", 0.82), acc, melange(acc, "#ffffff", 0.7))}
<div style="margin-top:34px;font:italic 400 92px/1 SDSerif;color:#111614" data-max="190">${nom}</div>
${poste ? `<div style="margin-top:14px;font:800 22px/1.2 SDJakarta;letter-spacing:.3em;text-transform:uppercase;color:${acc}">${poste}</div>` : ""}
${ligneContacts ? `<div style="margin-top:28px;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 18px;font:600 21px/1.3 SDJakarta">${ligneContacts}</div>` : ""}
<div style="width:100%;height:1.5px;background:${melange(acc, "#ffffff", 0.75)};margin-top:40px"></div></div>
<div style="position:absolute;left:100px;right:100px;top:${ligneContacts ? 640 : 580}px;bottom:60px;display:grid;grid-template-columns:1.6fr 1fr;gap:70px;align-items:start">
${col(`${blocProfil}${blocExp}`, 1050, 28)}
${col(`${blocForm}${liste(L.competences, comp)}${liste(L.langues, langues)}${liste(L.interets, interets)}`, 1050, 26)}</div>`);
  }

  // ——— 3. Moderne : grand nom en capitales, colonne gauche claire teintée, frise des expériences
  const frise = exps.length ? `<div style="margin-bottom:1.4em">${h(L.experiences)}<div style="position:relative;padding-left:1.6em;border-left:2px solid ${melange(acc, "#ffffff", 0.7)}">${exps.map((e) => `<div class="cv-x" style="position:relative"><span style="position:absolute;left:-2.02em;top:.25em;width:.85em;height:.85em;border-radius:50%;background:#fff;border:3px solid ${acc}"></span><div class="cv-xd" style="margin-bottom:.25em">${esc(e.periode)}</div><div class="cv-xp">${esc(e.poste)}</div>${e.employeur.trim() ? `<div class="cv-xe">${esc(e.employeur)}</div>` : ""}${e.details.trim() ? `<div class="cv-xx">${esc(e.details)}</div>` : ""}</div>`).join("")}</div></div>` : "";
  return racine(`<div style="position:absolute;left:0;top:0;bottom:0;width:430px;background:${melange(acc, "#ffffff", 0.92)}"></div>
<div style="position:absolute;left:0;top:0;bottom:0;width:12px;background:${acc}"></div>
<div style="position:absolute;left:80px;top:90px;width:290px;display:flex;flex-direction:column;align-items:center">${portrait(c, 270, melange(acc, "#ffffff", 0.6), "#fff", "#ffffff")}</div>
<div style="position:absolute;left:66px;width:318px;top:440px;bottom:60px">${col(`${blocContacts(acc, "#fff", "#2a312e")}${liste(L.competences, comp, true)}${liste(L.langues, langues)}${liste(L.interets, interets)}`, 1250, 25)}</div>
<div style="position:absolute;left:500px;right:80px;top:100px;bottom:60px">
<div style="font:800 84px/.98 SDJakarta;letter-spacing:-.03em;text-transform:uppercase;color:#0f1513" data-max="180">${nom}</div>
${poste ? `<div style="margin-top:20px;display:flex;align-items:center;gap:16px;font:800 24px/1.2 SDJakarta;letter-spacing:.2em;text-transform:uppercase;color:${acc}"><span style="width:44px;height:4px;background:${acc};border-radius:2px"></span>${poste}</div>` : ""}
<div style="height:56px"></div>
${col(`${blocProfil}${frise}${blocForm}`, 1340, 27)}</div>`);
}

// ———————————————————————————————————————————————————————————————— Smart TRAVEL : choix du design
// 10 mises en page × 12 couleurs sobres × 2 polices = 240 modèles. Pour chaque personne, 5 versions sont proposées
// d'après son domaine (questionnaire) et l'usage du pays visé (photo ou non) ; elle choisit, ajoute sa photo, télécharge.

export type ModeleCv = { style: number; couleur: string; police: "jakarta" | "montserrat" };

export const COULEURS_CV: { id: string; nom: string; acc: string }[] = [
  { id: "marine", nom: "Bleu marine", acc: "#1e3a8a" },
  { id: "bleu", nom: "Bleu", acc: "#1d4ed8" },
  { id: "petrole", nom: "Bleu pétrole", acc: "#0f766e" },
  { id: "emeraude", nom: "Émeraude", acc: "#047857" },
  { id: "foret", nom: "Vert forêt", acc: "#166534" },
  { id: "nuit", nom: "Vert nuit", acc: "#0b3d2e" },
  { id: "ardoise", nom: "Ardoise", acc: "#334155" },
  { id: "noir", nom: "Noir", acc: "#111827" },
  { id: "bordeaux", nom: "Bordeaux", acc: "#9f1239" },
  { id: "prune", nom: "Prune", acc: "#6d28d9" },
  { id: "terracotta", nom: "Terre cuite", acc: "#c2410c" },
  { id: "or", nom: "Or", acc: "#b7791f" },
];
export const POLICES_CV: { id: ModeleCv["police"]; nom: string }[] = [
  { id: "jakarta", nom: "Moderne" },
  { id: "montserrat", nom: "Affirmée" },
];
export const NB_MODELES = STYLES_CV.length * COULEURS_CV.length * POLICES_CV.length;

/** Ce qui se fait dans chaque domaine : couleurs sobres d'abord (finance, droit, santé), plus de liberté pour les métiers créatifs. */
const PAR_DOMAINE: Record<string, { couleurs: string[]; styles: number[] }> = {
  "Santé": { couleurs: ["petrole", "bleu", "emeraude"], styles: [2, 1, 0, 3, 5] },
  "Informatique": { couleurs: ["bleu", "ardoise", "prune"], styles: [3, 4, 0, 7, 1] },
  "Ingénierie et technique": { couleurs: ["ardoise", "marine", "terracotta"], styles: [0, 3, 4, 1, 7] },
  "Bâtiment et travaux": { couleurs: ["terracotta", "ardoise", "or"], styles: [1, 0, 4, 7, 3] },
  "Commerce et gestion": { couleurs: ["marine", "bleu", "bordeaux"], styles: [0, 1, 7, 3, 2] },
  "Enseignement": { couleurs: ["foret", "prune", "bleu"], styles: [5, 2, 1, 0, 3] },
  "Droit": { couleurs: ["marine", "bordeaux", "noir"], styles: [2, 0, 1, 5, 3] },
  "Agriculture": { couleurs: ["foret", "emeraude", "or"], styles: [1, 0, 5, 4, 2] },
  "Hôtellerie et restauration": { couleurs: ["bordeaux", "or", "terracotta"], styles: [5, 9, 8, 1, 0] },
  "Transport et logistique": { couleurs: ["marine", "ardoise", "bleu"], styles: [0, 1, 4, 3, 2] },
  "Arts et communication": { couleurs: ["prune", "terracotta", "bordeaux"], styles: [9, 8, 5, 7, 3] },
};
const PAR_DEFAUT = { couleurs: ["bleu", "emeraude", "ardoise"], styles: [0, 1, 3, 5, 2] };
/** Mise en page sans photo (lue le plus facilement par les logiciels de tri). */
export const STYLE_SANS_PHOTO = 6;

/** Les 5 versions proposées, la meilleure en premier. `photoUsuelle` : le pays visé attend-il une photo ? */
export function propositions(domaine: string | null | undefined, photoUsuelle: boolean): (ModeleCv & { raison: string })[] {
  const p = PAR_DOMAINE[domaine ?? ""] ?? PAR_DEFAUT;
  const styles = photoUsuelle ? p.styles.filter((s) => s !== STYLE_SANS_PHOTO) : [STYLE_SANS_PHOTO, ...p.styles.filter((s) => s !== STYLE_SANS_PHOTO)];
  return styles.slice(0, 5).map((style, n) => ({
    style,
    couleur: p.couleurs[n % p.couleurs.length],
    police: n % 2 ? ("montserrat" as const) : ("jakarta" as const),
    raison: style === STYLE_SANS_PHOTO ? "Sans photo, comme l'attendent les recruteurs de ce pays" : n === 0 ? "La plus adaptée à votre métier" : `Version ${n + 1}`,
  }));
}

export const LIBELLES: Record<"fr" | "en" | "de" | "it", Libelles> = {
  fr: { profil: "Profil", experiences: "Expériences", formations: "Formations", competences: "Compétences", langues: "Langues", interets: "Centres d'intérêt", contact: "Contact" },
  en: { profil: "Profile", experiences: "Experience", formations: "Education", competences: "Skills", langues: "Languages", interets: "Interests", contact: "Contact" },
  de: { profil: "Profil", experiences: "Berufserfahrung", formations: "Ausbildung", competences: "Kenntnisse", langues: "Sprachen", interets: "Interessen", contact: "Kontakt" },
  it: { profil: "Profilo", experiences: "Esperienze", formations: "Formazione", competences: "Competenze", langues: "Lingue", interets: "Interessi", contact: "Contatti" },
};
const MATERNELLE = { fr: "langue maternelle", en: "native", de: "Muttersprache", it: "madrelingua" };
const AUJOURDHUI = { fr: "aujourd'hui", en: "present", de: "heute", it: "oggi" };
const NE = { fr: "Né(e) le", en: "Born", de: "Geboren am", it: "Nato/a il" };

const mc = (v: string) => (/^\d{4}-\d{2}$/.test(v) ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : "");

/** Le CV de Smart TRAVEL mis dans la forme que lisent les mises en page. */
export function contenuDepuisCv(cv: CvTravel, modele: ModeleCv, naissanceUsuelle: boolean): Contenu {
  const l = cv.langueCv;
  const i = cv.identite;
  const periode = (d: string, f: string, enCours = false) => [mc(d), enCours ? AUJOURDHUI[l] : mc(f)].filter(Boolean).join(" – ");
  const naissance = naissanceUsuelle && i.naissance ? `${NE[l]} ${i.naissance.slice(8, 10)}.${i.naissance.slice(5, 7)}.${i.naissance.slice(0, 4)}` : "";
  return {
    titre: [i.prenom, i.nom].filter(Boolean).join(" "),
    sousTitre: i.titre,
    citation: cv.resume,
    photo: modele.style === STYLE_SANS_PHOTO ? "" : cv.photo,
    cadrage: 30,
    cv: {
      style: modele.style,
      email: i.email,
      tel: i.telephone,
      adresse: [[i.ville, i.pays].filter(Boolean).join(", "), naissance, naissanceUsuelle ? i.nationalite : ""].filter(Boolean).join(" · "),
      lien: i.lien.replace(/^https?:\/\/(www\.)?/, ""),
      experiences: cv.experiences.map((e) => ({ periode: periode(e.debut, e.fin, e.enCours), poste: e.poste, employeur: [e.employeur, e.lieu].filter(Boolean).join(", "), details: e.taches.map((t) => `• ${t}`).join("\n") })),
      formations: [
        ...cv.formations.map((f) => ({ periode: periode(f.debut, f.fin), diplome: f.diplome, ecole: [[f.etablissement, f.lieu].filter(Boolean).join(", "), f.detail].filter(Boolean).join(" · ") })),
        ...cv.certifications.map((c) => ({ periode: "", diplome: c, ecole: "" })),
      ],
      competences: cv.competences,
      langues: cv.langues.map((x) => `${x.langue} (${x.niveau === "Langue maternelle" ? MATERNELLE[l] : x.niveau})`),
      interets: cv.centres,
    },
  };
}

/** Le HTML du CV dans le modèle choisi (à mettre dans la page avec CSS_CV_TRAVEL). */
export function htmlModele(cv: CvTravel, modele: ModeleCv, naissanceUsuelle: boolean): string {
  const acc = COULEURS_CV.find((c) => c.id === modele.couleur)?.acc ?? COULEURS_CV[0].acc;
  const html = htmlCv(contenuDepuisCv(cv, modele, naissanceUsuelle), { acc }, LIBELLES[cv.langueCv]);
  return modele.police === "montserrat" ? html.split("SDJakarta").join("SDMont") : html;
}

export const CSS_CV_TRAVEL =
  `@font-face{font-family:"SDJakarta";src:url("/polices/plus-jakarta-sans.woff2") format("woff2");font-weight:200 800;font-display:block}` +
  `@font-face{font-family:"SDMont";src:url("/polices/montserrat.woff2") format("woff2");font-weight:100 900;font-display:block}` +
  `@font-face{font-family:"SDSerif";src:url("/polices/instrument-serif.woff2") format("woff2");font-weight:400;font-style:normal;font-display:block}` +
  `@font-face{font-family:"SDSerif";src:url("/polices/instrument-serif-italique.woff2") format("woff2");font-weight:400;font-style:italic;font-display:block}` +
  CSS_CV +
  `.cv-xx{white-space:pre-line}.cv-xt{flex-wrap:wrap;row-gap:.2em}.cv-xp{min-width:0}`;

function depart(el: HTMLElement) {
  if (!el.dataset.taille) el.dataset.taille = getComputedStyle(el).fontSize;
  el.style.fontSize = el.dataset.taille;
  return parseFloat(el.dataset.taille);
}
/** Les textes trop longs rétrécissent jusqu'à tenir dans la page (data-max = hauteur, data-maxw = largeur). */
export function ajuster(racine: HTMLElement) {
  for (const el of racine.querySelectorAll<HTMLElement>("[data-max]")) {
    const max = Number(el.dataset.max);
    let s = depart(el), n = 0;
    while (el.scrollHeight > max + 1 && s > 18 && n++ < 80) { s -= 2; el.style.fontSize = `${s}px`; }
  }
  for (const el of racine.querySelectorAll<HTMLElement>("[data-maxw]")) {
    const max = Number(el.dataset.maxw);
    let s = depart(el), n = 0;
    while (el.scrollWidth > max + 1 && s > 12 && n++ < 80) { s -= 1; el.style.fontSize = `${s}px`; }
  }
}

// Version anglaise du site (demande de Frank, 19/11/2026).
// Le site est écrit en français. Quand la personne choisit « EN », on charge le dictionnaire /i18n/en.json
// (tous les textes du site, traduits une fois) et on remplace, dans la page affichée, chaque texte français connu
// par sa traduction : textes, boutons, placeholders, aria-label, titres. Un observateur traduit aussi ce qui
// apparaît ensuite (changement de page, fenêtre, liste qui se charge). Revenir en français recharge la page.
// Le dictionnaire se refait avec scripts/i18n/extraire.mjs (textes nouveaux) puis scripts/i18n/assembler.mjs.

export type Langue = "fr" | "en";
const CLE = "tv-langue";
const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
const IGNORES = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE"]);

let dico: Map<string, string> | null = null;
let observateur: MutationObserver | null = null;

const normaliser = (s: string) => s.replace(/\s+/g, " ").trim();

export function langueChoisie(): Langue {
  try {
    return localStorage.getItem(CLE) === "en" ? "en" : "fr";
  } catch {
    return "fr";
  }
}

function traduireTexte(t: Text) {
  const v = t.nodeValue;
  if (!v || !dico) return;
  const n = normaliser(v);
  if (n.length < 2) return;
  const en = dico.get(n);
  if (!en || en === n) return;
  const avant = /^\s*/.exec(v)?.[0] ?? "";
  const apres = /\s*$/.exec(v)?.[0] ?? "";
  t.nodeValue = avant + en + apres;
}

function traduireElement(e: Element) {
  if (!dico) return;
  for (const a of ATTRS) {
    const v = e.getAttribute(a);
    if (!v) continue;
    const en = dico.get(normaliser(v));
    if (en && en !== v) e.setAttribute(a, en);
  }
}

/** Titre animé mot par mot (TitreAnime) : on traduit la phrase entière, puis on répartit les mots dans les morceaux. */
function traduireTitre(e: Element) {
  const fr = e.getAttribute("data-texte");
  const en = fr && dico?.get(normaliser(fr));
  if (!en || e.getAttribute("data-traduit-en") === en) return;
  const mots = en.split(" ");
  const morceaux = [...e.querySelectorAll("[data-mot]")];
  morceaux.forEach((m, i) => {
    const t = i === morceaux.length - 1 ? mots.slice(i).join(" ") : (mots[i] ?? "");
    if (m.firstChild) m.firstChild.nodeValue = t;
  });
  e.setAttribute("data-traduit-en", en);
}

function traduireArbre(racine: Node) {
  if (racine.nodeType === Node.TEXT_NODE) return traduireTexte(racine as Text);
  if (racine.nodeType !== Node.ELEMENT_NODE) return;
  const el = racine as Element;
  if (IGNORES.has(el.tagName) || el.closest("[data-pas-traduire]")) return;
  traduireElement(el);
  if (el.hasAttribute("data-texte")) traduireTitre(el);
  el.querySelectorAll("[data-texte]").forEach(traduireTitre);
  const marche = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === Node.ELEMENT_NODE && (IGNORES.has((n as Element).tagName) || (n as Element).hasAttribute("data-pas-traduire")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) traduireTexte(n as Text);
    else traduireElement(n as Element);
  }
}

export async function activerAnglais(): Promise<void> {
  document.documentElement.lang = "en";
  try {
    if (!dico) {
      const r = await fetch("/i18n/en.json", { cache: "force-cache" });
      dico = new Map(Object.entries((await r.json()) as Record<string, string>));
    }
    traduireArbre(document.body);
    document.title = dico.get(normaliser(document.title.replace(/ · Smart TRAVEL$/, ""))) ? `${dico.get(normaliser(document.title.replace(/ · Smart TRAVEL$/, "")))} · Smart TRAVEL` : document.title;
    observateur ??= new MutationObserver((changements) => {
      for (const c of changements) {
        if (c.type === "characterData") traduireTexte(c.target as Text);
        else if (c.type === "attributes") traduireElement(c.target as Element);
        else c.addedNodes.forEach(traduireArbre);
      }
    });
    observateur.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  } finally {
    document.documentElement.setAttribute("data-traduit", "1");
  }
}

export function choisirLangue(l: Langue) {
  try {
    localStorage.setItem(CLE, l);
  } catch {
    // Le choix vaudra pour cette page seulement.
  }
  if (l === "en") void activerAnglais();
  else window.location.reload();
}

/** Script lu avant l'affichage : en anglais, la page reste invisible le temps de la traduire (2,5 s au plus). */
export const SCRIPT_LANGUE = `try{if(localStorage.getItem("${CLE}")==="en"){var h=document.documentElement;h.setAttribute("data-langue","en");h.lang="en";setTimeout(function(){h.setAttribute("data-traduit","1")},2500)}}catch(e){}`;

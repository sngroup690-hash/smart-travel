// Le parrainage : chaque personne a un lien ; quand assez de nouveaux inscrits arrivent par ce lien (50 par défaut,
// réglage parrainage_seuil), la formule Complet lui est offerte automatiquement. Décision de Frank du 16/11/2026.
// La règle est tenue par la base (supabase/migrations/012_tv_guides_partage.sql) ; ici, l'affichage et le lien.

type Ligne = Record<string, unknown>;

const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

/** Où le navigateur garde le code reçu, en attendant que le nouvel inscrit ait son profil. */
export const CLE_INVITATION = "tv-parrain";
/** Un code gardé plus longtemps ne compte plus. */
export const JOURS_GARDE_CODE = 30;

export type Parrainage = {
  code: string;
  valides: number;
  seuil: number;
  jours: number;
  paliers: number;
  /** Le nombre d'inscrits à atteindre pour la prochaine récompense. */
  prochain: number;
  completPaye: boolean;
  completFin: string | null;
  recompenses: { palier: number; jours: number; le: string }[];
};

export function codeValide(code: string): boolean {
  return /^[A-Z2-9]{7}$/.test(code);
}

export function lienInvitation(origine: string, code: string): string {
  return `${origine.replace(/\/+$/, "")}/invitation/${code}`;
}

/** Le message prêt à envoyer sur WhatsApp. */
export function texteDePartage(lien: string): string {
  return `Je prépare mon départ à l'étranger avec Smart TRAVEL : les visas, le budget, chaque étape et un guide pour chaque pays. Tu peux l'essayer gratuitement pendant 7 jours avec mon lien : ${lien}`;
}

export function lienWhatsApp(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function versParrainage(v: unknown): Parrainage | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const p = v as Ligne;
  const code = texte(p.code);
  if (!codeValide(code)) return null;
  const seuil = Math.max(1, nombre(p.seuil) ?? 50);
  const valides = Math.max(0, nombre(p.valides) ?? 0);
  return {
    code,
    valides,
    seuil,
    jours: nombre(p.jours) ?? 30,
    paliers: nombre(p.paliers) ?? 0,
    prochain: nombre(p.prochain) ?? seuil * (Math.floor(valides / seuil) + 1),
    completPaye: p.completPaye === true,
    completFin: texte(p.completFin) || null,
    recompenses: (Array.isArray(p.recompenses) ? (p.recompenses as Ligne[]) : [])
      .map((r) => ({ palier: nombre(r.palier) ?? 0, jours: nombre(r.jours) ?? 0, le: texte(r.le) }))
      .filter((r) => r.palier > 0),
  };
}

/** Où en est la personne dans sa tranche en cours : « 12 sur 50 ». */
export function avancement(p: Parrainage): { faits: number; seuil: number; reste: number } {
  const faits = p.valides - (p.prochain - p.seuil);
  return { faits, seuil: p.seuil, reste: Math.max(0, p.prochain - p.valides) };
}

export async function lireParrainage(): Promise<Parrainage | null> {
  const { supabase } = await import("../supabase");
  const base = await supabase();
  const { data, error } = await base.rpc("tv_parrainage");
  if (error) throw error;
  return versParrainage(data);
}

export type Rattachement = { lie: boolean; raison: string };

/** Vrai quand il faut garder le code et réessayer plus tard (le profil n'est pas encore créé). */
export function aReessayer(r: Rattachement): boolean {
  return !r.lie && r.raison === "profil";
}

export async function rattacher(code: string): Promise<Rattachement> {
  const { supabase } = await import("../supabase");
  const base = await supabase();
  const { data, error } = await base.rpc("tv_parrainage_lier", { p_code: code });
  if (error) throw error;
  const d = (data && typeof data === "object" ? data : {}) as Ligne;
  return { lie: d.lie === true, raison: texte(d.raison) };
}

/** Le code gardé dans ce téléphone, s'il est encore valable. */
export function codeGarde(maintenant = Date.now()): string | null {
  try {
    const brut = localStorage.getItem(CLE_INVITATION);
    if (!brut) return null;
    const lu = JSON.parse(brut) as { code?: unknown; le?: unknown };
    const code = typeof lu.code === "string" ? lu.code : "";
    const le = typeof lu.le === "number" ? lu.le : 0;
    if (!codeValide(code) || maintenant - le > JOURS_GARDE_CODE * 86400000) {
      localStorage.removeItem(CLE_INVITATION);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

export function garderCode(code: string): void {
  try {
    if (codeValide(code)) localStorage.setItem(CLE_INVITATION, JSON.stringify({ code, le: Date.now() }));
  } catch {
    // Stockage refusé (navigation privée) : l'invitation ne pourra pas être comptée.
  }
}

export function oublierCode(): void {
  try {
    localStorage.removeItem(CLE_INVITATION);
  } catch {
    // Rien à faire.
  }
}

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { aReessayer, avancement, CLE_INVITATION, codeGarde, codeValide, garderCode, lienInvitation, lienWhatsApp, oublierCode, texteDePartage, versParrainage } from "./parrainage";

const MIGRATION = readFileSync(join(process.cwd(), "supabase", "migrations", "013_tv_guides_partage.sql"), "utf8");

// Un petit stockage en mémoire, à la place de celui du navigateur.
const memoire = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => memoire.get(k) ?? null,
    setItem: (k: string, v: string) => void memoire.set(k, v),
    removeItem: (k: string) => void memoire.delete(k),
  },
});

afterEach(() => memoire.clear());

describe("codes et liens", () => {
  it("n'accepte que des codes de 7 signes sans lettres trompeuses", () => {
    expect(codeValide("57MP5SP")).toBe(true);
    expect(codeValide("57mp5sp")).toBe(false);
    expect(codeValide("ABC")).toBe(false);
    expect(codeValide("O0I1ABC")).toBe(false);
    expect(MIGRATION).toContain("alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'");
  });

  it("fait un lien d'invitation et un message WhatsApp", () => {
    const lien = lienInvitation("https://travel.smartbookcm.com/", "57MP5SP");
    expect(lien).toBe("https://travel.smartbookcm.com/invitation/57MP5SP");
    const message = texteDePartage(lien);
    expect(message).toContain(lien);
    expect(message).toContain("7 jours");
    expect(lienWhatsApp(message)).toBe(`https://wa.me/?text=${encodeURIComponent(message)}`);
  });
});

describe("le code gardé dans le téléphone", () => {
  it("garde un code valable, puis l'oublie", () => {
    garderCode("57MP5SP");
    expect(codeGarde()).toBe("57MP5SP");
    oublierCode();
    expect(codeGarde()).toBeNull();
  });

  it("refuse un code mal formé et oublie un code de plus de 30 jours", () => {
    garderCode("pas bon");
    expect(codeGarde()).toBeNull();
    memoire.set(CLE_INVITATION, JSON.stringify({ code: "57MP5SP", le: Date.now() - 31 * 86400000 }));
    expect(codeGarde()).toBeNull();
    expect(memoire.has(CLE_INVITATION)).toBe(false);
  });

  it("ne réessaie que si le profil n'est pas encore là", () => {
    expect(aReessayer({ lie: false, raison: "profil" })).toBe(true);
    for (const raison of ["code", "soi", "deja", "ancien", "numero"]) expect(aReessayer({ lie: false, raison })).toBe(false);
    expect(aReessayer({ lie: true, raison: "" })).toBe(false);
  });
});

describe("où en est le parrain", () => {
  it("compte la tranche en cours", () => {
    const p = versParrainage({ code: "57MP5SP", valides: 62, seuil: 50, jours: 30, paliers: 1, prochain: 100, completPaye: true, completFin: "2026-12-23T12:00:00Z", recompenses: [{ palier: 1, jours: 30, le: "2026-11-16T12:00:00Z" }] });
    expect(p).not.toBeNull();
    expect(avancement(p!)).toEqual({ faits: 12, seuil: 50, reste: 38 });
    expect(p!.recompenses).toHaveLength(1);
  });

  it("part de zéro, et refuse une réponse sans code", () => {
    const p = versParrainage({ code: "57MP5SP", valides: 0, seuil: 50, jours: 30, paliers: 0, prochain: 50 });
    expect(avancement(p!)).toEqual({ faits: 0, seuil: 50, reste: 50 });
    expect(versParrainage({ valides: 3 })).toBeNull();
    expect(versParrainage(null)).toBeNull();
  });
});

describe("règles tenues par la base", () => {
  it("offre la formule Complet comme un paiement, à chaque tranche, une seule fois", () => {
    expect(MIGRATION).toContain("('parrainage_seuil', '50'");
    expect(MIGRATION).toContain("('parrainage_jours', '30'");
    expect(MIGRATION).toContain("complet_le = greatest(coalesce(x.complet_le, debut), debut) + make_interval(days => p_jours)");
    expect(MIGRATION).toContain("primary key (parrain_id, palier)");
    expect(MIGRATION).toContain("unique (parrain_id, telephone)");
    expect(MIGRATION).toContain("if pr.cree_le < now() - interval '7 days' then");
  });

  it("ne donne le lien du groupe et le téléchargement qu'après paiement", () => {
    expect(MIGRATION).toContain("v_paye := public.tv_complet_paye_de(u) or v_admin;");
    expect(MIGRATION).toContain("'telechargement', v_paye,");
    expect(MIGRATION).toContain("'lien', case when v_paye then v_lien end");
    for (const pays of ["de", "ca", "fr", "be", "lu", "it", "gb", "au", "tr", "cn"]) expect(MIGRATION).toContain(`('groupe_whatsapp_${pays}', '""'`);
  });
});

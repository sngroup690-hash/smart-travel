"use client";
// Rubrique « Guides pratiques » de l'application : chaque guide PDF, offert avec l'accès complet (ou déjà acheté avec l'e-mail
// du compte) ; sinon, acheter le guide seul ou prendre l'accès complet. Les liens de téléchargement viennent du relais
// (/travel/guide/abonne via /api/guide) : liens signés 24 h, jamais publics.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Download, Lock } from "lucide-react";
import { Bouton, Carte } from "@/components/ui/base";
import { prixFormate } from "@/lib/travel/guides-ebooks";
import { jetonDeConnexion } from "@/lib/travel/paiement-base";

type Guide = { slug: string; titre: string; sousTitre: string; prix: number; prixBarre: number | null; image: string; drapeaux: string[] };
type Fichier = { nom: string; taille: number | null; lien: string };

async function demander(corps: Record<string, unknown>) {
  const jeton = await jetonDeConnexion();
  if (!jeton) return { code: 401, d: { erreur: "Connectez-vous pour ouvrir vos guides." } };
  const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ abonne: true, jeton, ...corps }) }).catch(() => null);
  const d = r ? await r.json().catch(() => ({})) : { erreur: "Pas de connexion. Vérifiez votre réseau puis réessayez." };
  return { code: r?.status ?? 0, d };
}

export function GuidesPratiques({ guides }: { guides: Guide[] }) {
  const [acces, setAcces] = useState<{ complet: boolean; achetes: string[] } | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [fichiers, setFichiers] = useState<Record<string, Fichier[]>>({});
  const [erreur, setErreur] = useState<Record<string, string>>({});
  const [charge, setCharge] = useState<string | null>(null);

  useEffect(() => {
    demander({}).then(({ code, d }) => setAcces(code === 200 ? { complet: d.complet === true, achetes: Array.isArray(d.achetes) ? d.achetes : [] } : { complet: false, achetes: [] }));
  }, []);

  async function ouvrir(slug: string) {
    setOuvert(slug);
    if (fichiers[slug]) return;
    setCharge(slug);
    const { code, d } = await demander({ guide: slug });
    setCharge(null);
    if (code === 200 && Array.isArray(d.fichiers)) setFichiers((f) => ({ ...f, [slug]: d.fichiers }));
    else setErreur((e) => ({ ...e, [slug]: d.erreur || "Le guide n'a pas pu s'ouvrir. Réessayez dans un moment." }));
  }
  const possede = (slug: string) => !!acces && (acces.complet || acces.achetes.includes(slug));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">Pour immigrer sans agence</p>
        <h1 className="titre-lueur text-[26px]">Guides pratiques</h1>
        <p className="mt-1 text-petit text-ink-muted">
          {acces?.complet ? "Avec l'abonnement Complet, tous les guides sont compris : ouvrez-les et téléchargez-les." : "Un guide acheté seul n'ouvre que ce guide. L'abonnement Complet (1 mois, 6 mois ou 1 an) ouvre tous les guides."}
        </p>
      </div>
      {acces && !acces.complet && (
        <Carte phare className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] text-ink">Tous les guides offerts, plus le suivi de votre dossier pas à pas.</p>
          <Link href="/abonnement" className="bouton-vert inline-flex min-h-[48px] items-center justify-center rounded-champ px-5 text-[15px] font-semibold">Prendre l&apos;abonnement Complet</Link>
        </Carte>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {guides.map((g) => (
          <li key={g.slug}>
            <Carte className="flex h-full flex-col gap-3">
              <div className="flex gap-3">
                <div className="relative h-24 w-[72px] flex-none overflow-hidden rounded-lg bg-line">
                  {g.image && <Image src={g.image} alt="" fill sizes="72px" className="object-cover" />}
                </div>
                <div className="min-w-0">
                  <p className="text-mention text-ink-muted">{g.drapeaux.slice(0, 6).join(" ")}</p>
                  <h2 className="text-[16px] font-semibold leading-snug text-ink">{g.titre}</h2>
                  <p className="mt-0.5 line-clamp-2 text-petit text-ink-muted">{g.sousTitre}</p>
                </div>
              </div>
              {possede(g.slug) ? (
                <Bouton onClick={() => void ouvrir(g.slug)} disabled={charge === g.slug}><BookOpen aria-hidden size={18} /> {charge === g.slug ? "Ouverture…" : "Ouvrir mon guide"}</Bouton>
              ) : acces ? (
                <div className="mt-auto grid gap-2">
                  <Link href={`/guides/${g.slug}`} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600">
                    <Lock aria-hidden size={16} /> Acheter ce guide · {prixFormate(g.prix)}
                  </Link>
                  <Link href="/abonnement" className="text-center text-petit font-semibold text-green-700 underline">ou l&apos;avoir avec l&apos;abonnement Complet</Link>
                </div>
              ) : <div className="h-12 animate-pulse rounded-champ bg-line" aria-busy />}
              {ouvert === g.slug && erreur[g.slug] && <p className="text-petit text-danger">{erreur[g.slug]}</p>}
              {ouvert === g.slug && fichiers[g.slug] && (
                fichiers[g.slug].length ? (
                  <ul className="grid gap-2">
                    {fichiers[g.slug].map((f) => (
                      <li key={f.lien}>
                        <a href={f.lien} className="flex min-h-[48px] items-center gap-2 rounded-champ border border-line px-3 text-[14.5px] font-semibold text-ink hover:border-green-600">
                          <Download aria-hidden size={17} className="flex-none text-green-700" />
                          <span className="min-w-0 flex-1 truncate">{f.nom}</span>
                          {f.taille && <span className="text-mention text-ink-muted">{(f.taille / 1_048_576).toFixed(1)} Mo</span>}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-petit text-ink-muted">Ce guide est en cours de mise en ligne. Revenez bientôt.</p>
              )}
            </Carte>
          </li>
        ))}
      </ul>
    </div>
  );
}

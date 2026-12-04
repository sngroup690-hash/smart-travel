"use client";

// Admin → Guides : prix, textes des boutons, promotion, fichiers PDF, pixel et ventes des guides PDF (page /guides).
// Les guides se vendent sur Smart TRAVEL (Mobile Money ou carte) : le relais relit le prix et envoie les PDF déposés ici.
// Une case laissée vide reprend le texte par défaut du site. Tout est revérifié par la base (tv_admin_guide_modifier).

import { useState } from "react";
import { BookOpen, CheckCircle2, ExternalLink, EyeOff, FileText, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { deposerPdfGuide, lireGuidesAdmin, lireVentesGuides, listerPdfGuide, modifierGuideAdmin, retirerPdfGuide } from "@/lib/travel/admin-base";
import { messageAdmin } from "@/lib/travel/admin";
import { GUIDES, prixFormate, type GuideEbook } from "@/lib/travel/guides-ebooks";
import { BARRE_DEFAUT, BOUTONS_DEFAUT, SLUG_COMMUN } from "@/lib/travel/guides-reglages";
import { Attente, Refus, useChargement } from "./briques";

type Brut = Record<string, unknown>;
type Saisies = Record<string, string | boolean>;

const texte = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : Array.isArray(v) ? v.join("\n") : "");

function lignes(v: string | boolean | undefined): string[] {
  return typeof v === "string" ? v.split("\n").map((l) => l.trim()).filter(Boolean) : [];
}

function Etiquette({ pour, children, aide }: { pour: string; children: React.ReactNode; aide?: string }) {
  return (
    <label htmlFor={pour} className="flex flex-col gap-0.5">
      <span className="text-petit font-semibold text-ink">{children}</span>
      {aide ? <span className="text-mention text-ink-muted">{aide}</span> : null}
    </label>
  );
}

function useEnregistrer(slug: string, recharger: () => void) {
  const [etat, setEtat] = useState<{ enCours: boolean; message: string | null; ok: boolean }>({ enCours: false, message: null, ok: false });
  async function enregistrer(donnees: Brut) {
    setEtat({ enCours: true, message: null, ok: false });
    try {
      await modifierGuideAdmin(slug, donnees);
      setEtat({ enCours: false, message: "Enregistré. La page change en une minute au plus.", ok: true });
      recharger();
    } catch (e) {
      setEtat({ enCours: false, message: messageAdmin(e), ok: false });
    }
  }
  return { etat, enregistrer };
}

function Message({ etat }: { etat: { message: string | null; ok: boolean } }) {
  if (!etat.message) return null;
  return (
    <p role="status" className={cx("flex items-center gap-1.5 text-petit", etat.ok ? "text-green-700" : "text-danger")}>
      {etat.ok ? <CheckCircle2 aria-hidden size={15} /> : null}
      {etat.message}
    </p>
  );
}

function CarteCommuns({ valeurs, recharger }: { valeurs: Brut; recharger: () => void }) {
  const remiseLue = (valeurs.remise && typeof valeurs.remise === "object" ? valeurs.remise : {}) as Record<string, unknown>;
  const [s, setS] = useState<Saisies>({
    boutons: texte(valeurs.boutons),
    barre: texte(valeurs.barre),
    pixel: texte(valeurs.pixel),
    remisePct: remiseLue.pourcentage == null ? "" : String(remiseLue.pourcentage),
    remiseJours: remiseLue.jours == null ? "" : String(remiseLue.jours),
  });
  const { etat, enregistrer } = useEnregistrer(SLUG_COMMUN, recharger);
  const pixelValide = !s.pixel || /^\d{6,20}$/.test(String(s.pixel).trim());
  const pct = String(s.remisePct ?? "").trim();
  const jrs = String(s.remiseJours ?? "").trim();
  const remiseValide = (!pct || (/^\d{1,2}$/.test(pct) && Number(pct) <= 90)) && (!jrs || (/^\d{1,3}$/.test(jrs) && Number(jrs) >= 1));
  const remise = pct || jrs ? { ...(pct ? { pourcentage: Number(pct) } : {}), ...(jrs ? { jours: Number(jrs) } : {}) } : undefined;
  return (
    <Carte phare className="flex flex-col gap-4">
      <h2 className="text-[17px] font-bold text-ink">Pour toutes les pages des guides</h2>
      <div className="flex flex-col gap-1.5">
        <Etiquette pour="g-boutons" aide="Un texte par ligne. Ils sont utilisés tour à tour, du haut de la page jusqu'en bas.">
          Textes des boutons d&apos;achat
        </Etiquette>
        <textarea
          id="g-boutons"
          className="champ min-h-[140px] py-3 leading-6"
          placeholder={BOUTONS_DEFAUT.join("\n")}
          value={String(s.boutons)}
          onChange={(e) => setS({ ...s, boutons: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Etiquette pour="g-barre" aide="Le bouton de la barre fixée en bas de l'écran, toujours visible.">
          Bouton de la barre toujours visible
        </Etiquette>
        <input id="g-barre" className="champ" placeholder={BARRE_DEFAUT} value={String(s.barre)} onChange={(e) => setS({ ...s, barre: e.target.value })} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Etiquette
          pour="g-pixel"
          aide="L'identifiant (chiffres seulement) du pixel Meta des guides. Vide : les évènements vont au pixel de Smart TRAVEL."
        >
          Pixel Meta des guides
        </Etiquette>
        <input
          id="g-pixel"
          inputMode="numeric"
          className={cx("champ max-w-[320px]", !pixelValide && "border-danger")}
          placeholder="ex. 1234567890123456"
          value={String(s.pixel)}
          onChange={(e) => setS({ ...s, pixel: e.target.value.replace(/\s/g, "") })}
        />
        <a
          href="https://business.facebook.com/events_manager2/list/dataset"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[40px] items-center gap-1 text-mention font-semibold text-green-700 underline"
        >
          Ouvrir le Gestionnaire d&apos;évènements Meta <ExternalLink aria-hidden size={13} />
        </a>
        <p className="text-mention text-ink-muted">
          Les pages des guides envoient « Vue de page », « Vue du contenu », « Paiement commencé », « Infos de paiement » et « Achat ».
          Un seul pixel pour toute la vente des guides : il compte les visites, l&apos;ouverture du paiement, le paiement lancé et chaque achat confirmé.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-petit font-semibold text-ink">Cadeau après l&apos;achat : réduction sur l&apos;abonnement</p>
        <p className="text-mention text-ink-muted">
          Juste après l&apos;achat d&apos;un guide (page de téléchargement et e-mail), l&apos;acheteur reçoit une réduction sur les formules Essentiel et
          Complet pour suivre son dossier dans l&apos;application. Une seule fois par guide acheté. Vide : 30 % pendant 7 jours. 0 % : pas de cadeau.
        </p>
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-mention text-ink-muted">
            Réduction (%)
            <input
              inputMode="numeric"
              className={cx("champ w-[120px]", !remiseValide && "border-danger")}
              placeholder="30"
              value={String(s.remisePct ?? "")}
              onChange={(e) => setS({ ...s, remisePct: e.target.value.replace(/\D/g, "") })}
            />
          </label>
          <label className="flex flex-col gap-1 text-mention text-ink-muted">
            Valable (jours après l&apos;achat)
            <input
              inputMode="numeric"
              className={cx("champ w-[120px]", !remiseValide && "border-danger")}
              placeholder="7"
              value={String(s.remiseJours ?? "")}
              onChange={(e) => setS({ ...s, remiseJours: e.target.value.replace(/\D/g, "") })}
            />
          </label>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Bouton
          disabled={etat.enCours || !pixelValide || !remiseValide}
          onClick={() => enregistrer({ boutons: lignes(s.boutons), barre: String(s.barre).trim(), pixel: String(s.pixel).trim(), ...(remise ? { remise } : {}) })}
        >
          <Save aria-hidden size={16} /> Enregistrer
        </Bouton>
        <Message etat={etat} />
      </div>
    </Carte>
  );
}

const CHAMPS: { nom: string; libelle: string; genre?: "nombre" | "long" | "lignes" | "lien"; aide?: string; defaut: (g: GuideEbook) => string }[] = [
  { nom: "titre", libelle: "Titre", defaut: (g) => g.titre },
  { nom: "sousTitre", libelle: "Petit titre (au-dessus du titre)", defaut: (g) => g.sousTitre },
  { nom: "description", libelle: "Résumé", genre: "long", defaut: (g) => g.description },
  { nom: "prix", libelle: "Prix (FCFA)", genre: "nombre", defaut: (g) => String(g.prix) },
  { nom: "prixBarre", libelle: "Ancien prix barré (FCFA)", genre: "nombre", aide: "Plus haut que le prix : la remise en % s'affiche.", defaut: (g) => (g.prixBarre ? String(g.prixBarre) : "aucun") },
  { nom: "promo", libelle: "Phrase de promotion", aide: "Ex. « Offre de lancement ». Vide : rien n'est affiché.", defaut: () => "aucune" },
  { nom: "badge", libelle: "Badge jaune", defaut: (g) => g.badge ?? "aucun" },
  { nom: "boutons", libelle: "Textes des boutons de ce guide", genre: "lignes", aide: "Un par ligne. Vide : les textes communs.", defaut: () => "textes communs" },
];

function CarteGuide({ g, valeurs, recharger }: { g: GuideEbook; valeurs: Brut; recharger: () => void }) {
  const depart = (): Saisies => ({ ...Object.fromEntries(CHAMPS.map((c) => [c.nom, texte(valeurs[c.nom])])), masque: valeurs.masque === true });
  const [s, setS] = useState<Saisies>(depart);
  const { etat, enregistrer } = useEnregistrer(g.slug, recharger);
  const modifie = Object.keys(valeurs).filter((k) => k !== "_maj").length > 0;

  function donnees(): Brut {
    const d: Brut = {};
    for (const c of CHAMPS) {
      const v = String(s[c.nom] ?? "").trim();
      if (!v) continue;
      d[c.nom] = c.genre === "nombre" ? Number(v.replace(/\s/g, "")) : c.genre === "lignes" ? lignes(v) : v;
    }
    if (s.masque) d.masque = true;
    return d;
  }

  return (
    <details className="group carte rounded-carte open:border-green-700/40">
      <summary className="flex min-h-[60px] cursor-pointer items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <BookOpen aria-hidden size={18} className="shrink-0 text-green-700" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">{texte(valeurs.titre) || g.titre}</span>
          <span className="text-mention text-ink-muted">
            {prixFormate(Number(valeurs.prix) || g.prix)}
            {modifie ? " · modifié" : ""}
          </span>
        </span>
        {valeurs.masque === true ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2.5 py-1 text-mention text-ink">
            <EyeOff aria-hidden size={13} /> Caché
          </span>
        ) : null}
      </summary>
      <div className="flex flex-col gap-4 border-t border-line p-4">
        <a href={`/guides/${g.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-1 text-petit font-semibold text-green-700 underline">
          Voir la page du guide <ExternalLink aria-hidden size={14} />
        </a>
        <div className="grid gap-4 sm:grid-cols-2">
          {CHAMPS.map((c) => {
            const id = `${g.slug}-${c.nom}`;
            const val = String(s[c.nom] ?? "");
            const changer = (v: string) => setS({ ...s, [c.nom]: v });
            const large = c.genre === "long" || c.genre === "lignes" || c.genre === "lien" || c.nom === "titre";
            return (
              <div key={c.nom} className={cx("flex flex-col gap-1.5", large && "sm:col-span-2")}>
                <Etiquette pour={id} aide={c.aide}>
                  {c.libelle}
                </Etiquette>
                {c.genre === "long" || c.genre === "lignes" ? (
                  <textarea id={id} className="champ min-h-[96px] py-3 leading-6" placeholder={c.defaut(g)} value={val} onChange={(e) => changer(e.target.value)} />
                ) : (
                  <input
                    id={id}
                    className="champ"
                    inputMode={c.genre === "nombre" ? "numeric" : c.genre === "lien" ? "url" : undefined}
                    placeholder={c.defaut(g)}
                    value={val}
                    onChange={(e) => changer(e.target.value)}
                  />
                )}
              </div>
            );
          })}
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-petit text-ink">
          <input type="checkbox" className="size-5 accent-green-700" checked={s.masque === true} onChange={(e) => setS({ ...s, masque: e.target.checked })} />
          Cacher ce guide de la liste (sa page reste ouverte pour les pubs)
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <Bouton disabled={etat.enCours} onClick={() => enregistrer(donnees())}>
            <Save aria-hidden size={16} /> Enregistrer
          </Bouton>
          {modifie ? (
            <Bouton
              variante="secondaire"
              disabled={etat.enCours}
              onClick={() => {
                if (!window.confirm("Remettre ce guide à ses textes et prix d'origine ?")) return;
                setS(Object.fromEntries([...CHAMPS.map((c) => [c.nom, ""]), ["masque", false]]));
                enregistrer({});
              }}
            >
              <RotateCcw aria-hidden size={16} /> Remettre d&apos;origine
            </Bouton>
          ) : null}
          <Message etat={etat} />
        </div>
        <FichiersGuide slug={g.slug} />
      </div>
    </details>
  );
}

/** Les PDF envoyés à l'acheteur après paiement (coffre privé travel-guides/<guide>/). */
function FichiersGuide({ slug }: { slug: string }) {
  const { donnees, erreur, enCours, recharger } = useChargement(() => listerPdfGuide(slug), `pdf-${slug}`);
  const [envoi, setEnvoi] = useState<string | null>(null);
  const [message, setMessage] = useState<{ texte: string; ok: boolean } | null>(null);

  async function deposer(liste: FileList | null) {
    if (!liste?.length) return;
    setMessage(null);
    try {
      for (const f of Array.from(liste)) {
        if (!/\.pdf$/i.test(f.name)) throw new Error(`« ${f.name} » n'est pas un PDF.`);
        if (f.size > 50 * 1024 * 1024) throw new Error(`« ${f.name} » dépasse 50 Mo : compressez-le d'abord (par exemple sur ilovepdf.com).`);
        setEnvoi(f.name);
        await deposerPdfGuide(slug, f);
      }
      setMessage({ texte: "Fichier(s) déposé(s). Les prochains acheteurs les recevront.", ok: true });
    } catch (e) {
      setMessage({ texte: messageAdmin(e), ok: false });
    } finally {
      setEnvoi(null);
      recharger();
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-carte border border-line bg-[var(--carte-haut)] p-4">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <FileText aria-hidden size={17} className="text-green-700" /> Fichiers PDF envoyés après l&apos;achat
      </p>
      {erreur ? <p className="text-petit text-danger">{erreur}</p> : null}
      {enCours && !donnees ? <p className="text-petit text-ink-muted">Lecture des fichiers…</p> : null}
      {donnees && donnees.length === 0 ? (
        <p className="rounded-champ bg-yellow-100 px-3 py-2 text-petit text-ink">
          Aucun fichier : un acheteur ne recevrait rien. Déposez le ou les PDF de ce guide.
        </p>
      ) : null}
      {donnees?.length ? (
        <ul className="flex flex-col gap-2">
          {donnees.map((f) => (
            <li key={f.nom} className="flex items-center gap-3 text-petit text-ink">
              <span className="min-w-0 flex-1 truncate">{f.nom}</span>
              <span className="shrink-0 text-mention text-ink-muted">{(f.taille / 1_048_576).toFixed(1).replace(".", ",")} Mo</span>
              <button
                type="button"
                aria-label={`Retirer ${f.nom}`}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-white hover:text-danger"
                onClick={async () => {
                  if (!window.confirm(`Retirer « ${f.nom} » ? Les prochains acheteurs ne le recevront plus.`)) return;
                  try {
                    await retirerPdfGuide(slug, f.nom);
                  } catch (e) {
                    setMessage({ texte: messageAdmin(e), ok: false });
                  }
                  recharger();
                }}
              >
                <Trash2 aria-hidden size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <label className={cx("inline-flex min-h-[48px] w-fit cursor-pointer items-center gap-2 rounded-champ border border-line bg-white px-4 text-[15px] font-semibold text-ink hover:border-green-600", envoi && "pointer-events-none opacity-60")}>
        <Upload aria-hidden size={16} />
        {envoi ? `Envoi de ${envoi}…` : "Déposer un ou plusieurs PDF"}
        <input type="file" accept="application/pdf,.pdf" multiple className="sr-only" onChange={(e) => void deposer(e.target.files)} />
      </label>
      {message ? <p className={cx("text-petit", message.ok ? "text-green-700" : "text-danger")}>{message.texte}</p> : null}
    </div>
  );
}

const STATUTS: Record<string, string> = { reussi: "Payé", en_cours: "En attente", echoue: "Échoué" };

function VentesGuides() {
  const { donnees, erreur, recharger } = useChargement(lireVentesGuides, "ventes-guides");
  if (erreur) return <Refus message={erreur} reessayer={recharger} />;
  if (!donnees) return null;
  const ventes = donnees.ventes.slice(0, 60);
  return (
    <Carte className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[17px] font-bold text-ink">Ventes des guides</h2>
        <p className="text-petit text-ink-muted">
          {donnees.nombre} payée{donnees.nombre > 1 ? "s" : ""} · <strong className="text-green-700">{prixFormate(donnees.total_fcfa)}</strong>
        </p>
      </div>
      {ventes.length === 0 ? <p className="text-petit text-ink-muted">Aucune vente pour l&apos;instant.</p> : null}
      <ul className="flex flex-col divide-y divide-[var(--line)]">
        {ventes.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-petit">
            <span className={cx("rounded-full px-2 py-0.5 text-mention font-semibold", v.statut === "reussi" ? "bg-green-100 text-green-700" : v.statut === "echoue" ? "bg-[#e5484d]/12 text-[#e5484d]" : "bg-yellow-100 text-ink")}>
              {STATUTS[v.statut] ?? v.statut}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium text-ink">{v.titre}</span>
            <span className="text-ink">{prixFormate(v.montant_fcfa)}</span>
            <span className="w-full truncate text-mention text-ink-muted sm:w-auto">
              {v.nom ? `${v.nom} · ` : ""}
              {v.email}
              {v.telephone ? ` · ${v.telephone}` : ""} · {new Date(v.cree_le).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              {v.statut === "reussi" && !v.email_envoye_le ? " · e-mail non parti" : ""}
            </span>
          </li>
        ))}
      </ul>
    </Carte>
  );
}

export function AdminGuides() {
  const { donnees, erreur, enCours, recharger } = useChargement(lireGuidesAdmin, "guides");
  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="font-titre text-[26px] font-bold text-ink">Guides PDF</h1>
        <p className="text-petit text-ink-muted">
          Prix, fichiers PDF, textes des boutons, pixel et ventes des pages{" "}
          <a href="/guides" target="_blank" rel="noopener noreferrer" className="text-green-700 underline">
            travel.smartbookcm.com/guides
          </a>
          . Une case vide reprend le texte d&apos;origine (écrit en gris).
        </p>
      </header>
      {erreur ? <Refus message={erreur} reessayer={recharger} /> : null}
      {enCours && !donnees ? <Attente lignes={4} /> : null}
      {donnees ? (
        <>
          <VentesGuides />
          <CarteCommuns key={`c-${String(donnees[SLUG_COMMUN]?._maj ?? "")}`} valeurs={donnees[SLUG_COMMUN] ?? {}} recharger={recharger} />
          <div className="flex flex-col gap-2.5">
            {GUIDES.map((g) => (
              <CarteGuide key={`${g.slug}-${String(donnees[g.slug]?._maj ?? "")}`} g={g} valeurs={donnees[g.slug] ?? {}} recharger={recharger} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

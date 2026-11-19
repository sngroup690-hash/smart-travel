"use client";

// Mes candidatures : où j'ai postulé, où j'en suis, ce qu'il faut faire maintenant.

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Copy, Mail, MessageCircle, Plus, Trash2 } from "lucide-react";
import { Bouton, Carte, TitreCarte, cx } from "@/components/ui/base";
import { Feuille } from "@/components/ui/Feuille";
import { dateCourte } from "@/lib/travel/conseiller";
import { aRelancer, aujourdhuiIso, creerCandidature, messageRelance, lireCandidatures, modifierCandidature, nomStatut, prochainGeste, STATUTS, supprimerCandidature, type Candidature, type Statut } from "@/lib/travel/emploi";
import { useSession } from "../Session";

const CHAMP = "h-12 w-full rounded-champ border border-line bg-white px-3 text-[16px] text-ink outline-none focus:border-green-600";

/** `apercu` : données fournies d'avance (contrôle de l'écran sans compte) ; rien n'est alors lu en base. */
export function Candidatures({ apercu }: { apercu?: Candidature[] }) {
  const s = useSession();
  const [liste, setListe] = useState<Candidature[]>(apercu ?? []);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">(apercu ? "" : "en-cours");
  const [erreur, setErreur] = useState("");
  const [ajout, setAjout] = useState(false);
  const [nouvelle, setNouvelle] = useState({ titre: "", employeur: "", url: "" });
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [aujourdhui, setAujourdhui] = useState<Date | null>(null);

  useEffect(() => setAujourdhui(new Date()), []);

  useEffect(() => {
    if (apercu || !s.userId || !s.profilEnLigne) return;
    let vivant = true;
    lireCandidatures()
      .then((l) => {
        if (!vivant) return;
        setListe(l);
        setEtat("");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [apercu, s.userId, s.profilEnLigne]);

  const compte = useMemo(() => {
    const c: Partial<Record<Statut, number>> = {};
    for (const x of liste) c[x.statut] = (c[x.statut] ?? 0) + 1;
    return c;
  }, [liste]);

  async function changer(c: Candidature, morceau: Parameters<typeof modifierCandidature>[1]) {
    setErreur("");
    // Passer à « Envoyée » ou « Relancée » note la date du jour si elle manque.
    const jour = aujourdhuiIso(new Date());
    const complet = { ...morceau };
    if (morceau.statut === "envoyee" && !c.envoyeeLe) complet.envoyeeLe = jour;
    if (morceau.statut === "relancee" && !c.relanceLe) complet.relanceLe = jour;
    try {
      const maj = await modifierCandidature(c.id, complet);
      setListe((l) => l.map((x) => (x.id === c.id ? maj : x)));
    } catch {
      setErreur("La modification n'a pas pu être enregistrée. Réessayez.");
    }
  }

  async function ajouter() {
    const titre = nouvelle.titre.trim();
    if (titre.length < 2) return;
    setErreur("");
    const url = nouvelle.url.trim();
    try {
      const c = await creerCandidature({ titre, employeur: nouvelle.employeur, url: /^https?:\/\/\S+$/.test(url) ? url : "", statut: "a_envoyer" });
      setListe((l) => [c, ...l]);
      setNouvelle({ titre: "", employeur: "", url: "" });
      setAjout(false);
    } catch {
      setErreur("La candidature n'a pas pu être ajoutée. Réessayez.");
    }
  }

  async function retirer(c: Candidature) {
    try {
      await supprimerCandidature(c.id);
      setListe((l) => l.filter((x) => x.id !== c.id));
      setOuverte(null);
    } catch {
      setErreur("La suppression n'a pas pu être faite. Réessayez.");
    }
  }

  if (etat === "en-cours") return <div className="h-40 animate-pulse rounded-carte bg-line" aria-busy />;
  if (etat === "erreur") return <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">Pas de connexion pour l&apos;instant. Réessayez dans un moment.</p>;

  const active = liste.find((c) => c.id === ouverte) ?? null;

  return (
    <div className="flex flex-col gap-4">
      <Carte className="flex flex-col gap-3">
        <TitreCarte droite={<span className="montant font-titre text-[20px] font-bold text-ink">{liste.length}</span>}>Mes candidatures</TitreCarte>
        {aujourdhui && liste.some((c) => aRelancer(c, aujourdhui)) ? (
          <p className="rounded-champ bg-yellow-100 px-3 py-2 text-petit font-semibold text-ink">
            {liste.filter((c) => aRelancer(c, aujourdhui)).length} candidature(s) à relancer : le message est prêt sous chacune.
          </p>
        ) : null}
        {liste.length ? (
          <ul className="flex flex-wrap gap-2">
            {STATUTS.filter((x) => compte[x.code]).map((x) => (
              <li key={x.code} className="rounded-full border border-line bg-white px-3 py-1 text-mention text-ink-muted">
                {x.nom} : <span className="montant font-semibold text-ink">{compte[x.code]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-petit text-ink-muted">
            Notez ici chaque candidature envoyée : vous saurez toujours où vous en êtes, et quand relancer. Depuis l&apos;onglet Offres, le bouton « J&apos;ai postulé » l&apos;ajoute tout seul.
          </p>
        )}
        <Bouton variante="secondaire" onClick={() => setAjout(true)}>
          <Plus aria-hidden size={18} /> Ajouter une candidature
        </Bouton>
      </Carte>

      {erreur ? (
        <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
          {erreur}
        </p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {liste.map((c) => {
          const geste = aujourdhui ? prochainGeste(c, aujourdhui) : "";
          return (
            <li key={c.id} className="carte flex flex-col gap-2 rounded-carte p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[16px] font-semibold leading-snug text-ink">{c.titre}</h3>
                  <p className="text-petit text-ink-muted">{[c.employeur, c.lieu].filter(Boolean).join(" · ") || "Employeur non noté"}</p>
                </div>
                <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-mention font-semibold", c.statut === "acceptee" || c.statut === "entretien" ? "bg-green-100 text-green-700" : c.statut === "refusee" ? "bg-line text-ink-muted" : "bg-yellow-100 text-ink")}>
                  {nomStatut(c.statut)}
                </span>
              </div>
              <p className="text-mention text-ink-muted">
                {c.envoyeeLe ? `Envoyée le ${dateCourte(c.envoyeeLe)}` : "Pas encore envoyée"}
                {c.relanceLe ? ` · relancée le ${dateCourte(c.relanceLe)}` : ""}
              </p>
              {geste ? <p className="rounded-champ border border-line bg-bg px-3 py-2 text-petit text-ink">{geste}</p> : null}
              {aujourdhui && aRelancer(c, aujourdhui) ? <Relance c={c} nom={s.nom} relancee={() => void changer(c, { statut: "relancee" })} /> : null}
              {c.note ? <p className="whitespace-pre-wrap text-petit text-ink-muted">{c.note}</p> : null}
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <label className="min-w-0">
                  <span className="sr-only">Où en est cette candidature</span>
                  <select value={c.statut} onChange={(e) => void changer(c, { statut: e.target.value as Statut })} className="h-11 rounded-champ border border-line bg-white px-2 text-petit text-ink outline-none focus:border-green-600">
                    {STATUTS.map((x) => (
                      <option key={x.code} value={x.code}>
                        {x.nom}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={() => setOuverte(c.id)} className="inline-flex min-h-[44px] items-center rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600">
                  Dates et notes
                </button>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 px-2 text-petit font-medium text-green-700 underline">
                    Annonce <ArrowUpRight aria-hidden size={14} />
                  </a>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <Feuille ouverte={ajout} surFermeture={() => setAjout(false)} titre="Ajouter une candidature" description="Pour une offre trouvée ailleurs, ou une candidature spontanée.">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void ajouter();
          }}
        >
          <label>
            <span className="mb-1 block text-petit font-medium text-ink">Poste</span>
            <input value={nouvelle.titre} onChange={(e) => setNouvelle({ ...nouvelle, titre: e.target.value })} maxLength={200} className={CHAMP} />
          </label>
          <label>
            <span className="mb-1 block text-petit font-medium text-ink">Employeur</span>
            <input value={nouvelle.employeur} onChange={(e) => setNouvelle({ ...nouvelle, employeur: e.target.value })} maxLength={160} className={CHAMP} />
          </label>
          <label>
            <span className="mb-1 block text-petit font-medium text-ink">Lien de l&apos;annonce (facultatif)</span>
            <input value={nouvelle.url} onChange={(e) => setNouvelle({ ...nouvelle, url: e.target.value })} maxLength={600} inputMode="url" placeholder="https://" className={CHAMP} />
          </label>
          <Bouton type="submit" disabled={nouvelle.titre.trim().length < 2}>
            Ajouter
          </Bouton>
        </form>
      </Feuille>

      <Feuille ouverte={active !== null} surFermeture={() => setOuverte(null)} titre={active?.titre ?? "Candidature"}>
        {active ? (
          <div className="flex flex-col gap-3">
            <label>
              <span className="mb-1 block text-petit font-medium text-ink">Date d&apos;envoi</span>
              <input type="date" value={active.envoyeeLe ?? ""} onChange={(e) => void changer(active, { envoyeeLe: e.target.value || null })} className={CHAMP} />
            </label>
            <label>
              <span className="mb-1 block text-petit font-medium text-ink">Date de la relance</span>
              <input type="date" value={active.relanceLe ?? ""} onChange={(e) => void changer(active, { relanceLe: e.target.value || null })} className={CHAMP} />
            </label>
            <label>
              <span className="mb-1 block text-petit font-medium text-ink">Notes (nom du recruteur, date d&apos;entretien, réponse reçue)</span>
              <textarea
                key={active.id}
                rows={4}
                maxLength={1500}
                defaultValue={active.note}
                onBlur={(e) => {
                  if (e.target.value !== active.note) void changer(active, { note: e.target.value });
                }}
                className="w-full resize-none rounded-champ border border-line bg-white px-3 py-2 text-[16px] text-ink outline-none focus:border-green-600"
              />
            </label>
            <Bouton variante="discret" onClick={() => void retirer(active)}>
              <Trash2 aria-hidden size={18} /> Supprimer cette candidature
            </Bouton>
          </div>
        ) : null}
      </Feuille>
    </div>
  );
}

/** Le message de relance prêt à envoyer (7 jours après l'envoi), à copier ou à ouvrir dans l'e-mail ou WhatsApp. */
function Relance({ c, nom, relancee }: { c: Candidature; nom: string; relancee: () => void }) {
  const [copie, setCopie] = useState(false);
  const m = messageRelance(c, nom);
  const bouton = "inline-flex min-h-[44px] items-center gap-1.5 rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600";
  return (
    <div className="flex flex-col gap-2 rounded-champ border border-green-600/40 bg-green-50 p-3">
      <p className="text-petit font-semibold text-ink">Votre message de relance, prêt à envoyer</p>
      <p className="whitespace-pre-wrap rounded-champ bg-white p-3 text-petit text-ink">{m.texte}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={bouton}
          onClick={() => {
            void navigator.clipboard?.writeText(m.texte).then(() => setCopie(true)).catch(() => undefined);
          }}
        >
          <Copy aria-hidden size={16} /> {copie ? "Copié" : "Copier"}
        </button>
        <a className={bouton} href={`mailto:?subject=${encodeURIComponent(m.objet)}&body=${encodeURIComponent(m.texte)}`}>
          <Mail aria-hidden size={16} /> E-mail
        </a>
        <a className={bouton} href={`https://wa.me/?text=${encodeURIComponent(m.texte)}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden size={16} /> WhatsApp
        </a>
        <button type="button" className="inline-flex min-h-[44px] items-center rounded-champ bg-green-600 px-3 text-petit font-semibold text-[#ffffff]" onClick={relancee}>
          C&apos;est fait : j&apos;ai relancé
        </button>
      </div>
    </div>
  );
}

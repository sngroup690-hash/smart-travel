"use client";

// Le questionnaire d'arrivée : 4 écrans de questions, puis le résultat du calculateur.
// Tout se passe dans le téléphone ; le compte n'est demandé qu'à la fin, pour garder le plan.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Briefcase, Camera, Check, GraduationCap, Languages } from "lucide-react";
import { Bouton, Carte, Puce, cx } from "@/components/ui/base";
import { Feuille } from "@/components/ui/Feuille";
import { ecrire, versEuro } from "@/lib/travel/devises";
import { calculerFaisabilite, reponsesCompletes } from "@/lib/travel/faisabilite";
import { DESTINATIONS, DIPLOMES, DOMAINES, LANGUES, PAYS_DEPART, PROJETS, SITUATIONS, paysDepart } from "@/lib/travel/pays";
import { Drapeau } from "./Drapeau";
import type { Apercu, Projet, Reponses } from "@/lib/travel/types";
import { EntreeRapide } from "./EntreeRapide";
import { Logo, NOM } from "./Coque";
import { ResultatFaisabilite } from "./Resultat";
import { useSession } from "./Session";
import { ouvrirCadeau } from "@/lib/travel/tunnel";

const ICONES: Record<Projet, typeof Briefcase> = { ETUDES: GraduationCap, TRAVAIL: Briefcase, LANGUE: Languages, TOURISME: Camera };

const TITRES = ["Votre projet", "Départ et destination", "Votre profil", "Votre situation", "Votre faisabilité"];

// Frank (18/11/2026) : « ludique, fluide, animé » ; ce qui reste à choisir clignote pour guider la personne.
function Question({ titre, aide, manque = false, relance = 0, children }: { titre: string; aide?: string; manque?: boolean; relance?: number; children: React.ReactNode }) {
  return (
    <fieldset
      key={manque && relance ? `relance-${relance}` : "q"}
      data-manque={manque || undefined}
      className={cx("q-question flex flex-col gap-2 rounded-carte", manque && "q-manque", manque && relance > 0 && "q-relance")}
    >
      <legend className="mb-1 text-[15px] font-semibold text-ink">
        {titre}
        {manque ? <span className="q-pastille" aria-label="(à choisir)" /> : null}
      </legend>
      {aide ? <p className="-mt-1 text-petit text-ink-muted">{aide}</p> : null}
      {children}
    </fieldset>
  );
}

/** Les questions sans réponse de l'étape (celles qui clignotent). */
function manquants(etape: number, r: Reponses): Set<string> {
  const m = new Set<string>();
  if (etape === 0 && r.projet === null) m.add("projet");
  if (etape === 1) {
    if (!r.paysDepart) m.add("pays");
    if (!r.villeDepart || !r.villeDepart.trim()) m.add("ville");
    if (!r.destination) m.add("destination");
  }
  if (etape === 2 && r.diplome === null) m.add("diplome");
  if (etape === 3) {
    if (r.passeport === null || (r.passeport && !r.passeportExpire)) m.add("passeport");
    if (r.situation === null) m.add("situation");
    if (r.capital === null || r.capital < 0 || !r.devise) m.add("capital");
  }
  return m;
}

function etapeValide(etape: number, r: Reponses): boolean {
  if (etape === 0) return r.projet !== null;
  if (etape === 1) return Boolean(r.paysDepart && r.villeDepart && r.villeDepart.trim() && r.destination);
  if (etape === 2) return r.diplome !== null;
  if (etape === 3) return r.passeport !== null && r.situation !== null && r.capital !== null && r.capital >= 0 && Boolean(r.devise) && (r.passeport === false || Boolean(r.passeportExpire));
  return true;
}

export function Questionnaire({ modification = false }: { modification?: boolean }) {
  const s = useSession();
  const routeur = useRouter();
  const { reponses: r, changer } = s;
  const [etape, setEtapeBrute] = useState(0);
  const [sens, setSens] = useState<"avant" | "arriere">("avant");
  const [relance, setRelance] = useState(0);
  const setEtape = (n: number) => {
    setSens(n >= etape ? "avant" : "arriere");
    setRelance(0);
    setEtapeBrute(n);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const manque = manquants(etape, r);
  const vide = (cle: string) => manque.has(cle);
  // Continuer sans tout avoir choisi : les questions manquantes clignotent et la première vient à l'écran.
  const avancer = () => {
    if (etapeValide(etape, r)) return setEtape(etape + 1);
    setRelance((n) => n + 1);
    try { navigator.vibrate?.(60); } catch { /* pas de vibreur */ }
    window.setTimeout(() => document.querySelector("[data-manque]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 30);
  };
  const [destinations, setDestinations] = useState(DESTINATIONS.map((d) => ({ code: d.code, nom: d.nom })));
  const [apercu, setApercu] = useState<(Apercu & { departExact: boolean }) | null>(null);
  const [chargement, setChargement] = useState<"" | "en-cours" | "absent" | "erreur">("");
  const [connexion, setConnexion] = useState(false);
  const [envoi, setEnvoi] = useState<"" | "en-cours" | string>("");

  // Les destinations ouvertes viennent de la base (on peut en ajouter sans toucher au code).
  useEffect(() => {
    let vivant = true;
    import("@/lib/travel/base")
      .then(({ lireDestinations }) => lireDestinations())
      .then((liste) => {
        if (vivant && liste.length) setDestinations(liste);
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, []);

  // On reprend là où la personne s'était arrêtée.
  useEffect(() => {
    if (!s.pret) return;
    if (reponsesCompletes(s.reponses) && !modification) setEtape(4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.pret]);

  // À l'écran du résultat : on lit les montants officiels du parcours choisi.
  useEffect(() => {
    if (etape !== 4 || !r.paysDepart || !r.destination || !r.projet) return;
    let vivant = true;
    setChargement("en-cours");
    import("@/lib/travel/base")
      .then(({ lireApercu }) => lireApercu(r.paysDepart!, r.destination!, r.projet!))
      .then((a) => {
        if (!vivant) return;
        setApercu(a);
        setChargement(a ? "" : "absent");
      })
      .catch(() => vivant && setChargement("erreur"));
    return () => {
      vivant = false;
    };
  }, [etape, r.paysDepart, r.destination, r.projet]);

  const pays = paysDepart(r.paysDepart);
  // La monnaie affichée est retenue d'office : avant, « FCFA » s'affichait sans être choisi et le bouton restait bloqué.
  const deviseParDefaut = pays?.devise ?? "XAF";
  useEffect(() => {
    if (etape === 3 && !r.devise) changer({ devise: deviseParDefaut });
  }, [etape, r.devise, deviseParDefaut, changer]);
  const faisabilite = useMemo(() => (apercu ? calculerFaisabilite(apercu, r, s.taux) : null), [apercu, r, s.taux]);
  const capitalEur = r.capital !== null && r.devise ? versEuro(r.capital, r.devise, s.taux) : null;

  async function terminer() {
    if (!s.userId) {
      setConnexion(true);
      return;
    }
    setEnvoi("en-cours");
    const erreur = await s.enregistrer();
    if (erreur) return setEnvoi(erreur);
    routeur.push("/accueil");
  }

  if (!s.pret) return <div className="min-h-dvh" aria-busy />;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col px-4 pb-10 pt-safe">
      <header className="flex items-center gap-3 py-4">
        <Logo taille={36} />
        <div className="min-w-0 flex-1">
          <p className="font-titre text-[15px] font-semibold text-ink">{NOM}</p>
          <p className="text-mention text-ink-muted">
            Étape {etape + 1} sur 5 · {TITRES[etape]}
          </p>
        </div>
      </header>
      <div className="mb-5 grid grid-cols-5 gap-1.5" aria-hidden>
        {TITRES.map((t, i) => (
          <span key={t} className="relative h-1.5 overflow-hidden rounded-full bg-line">
            <span className={cx("q-barre absolute inset-0 rounded-full bg-green-600", i <= etape && "q-barre-pleine", i === etape && "q-barre-active")} />
          </span>
        ))}
      </div>

      <div className="scene questionnaire flex-1">
        <div key={etape} className={cx("flex flex-col gap-5", sens === "avant" ? "q-entre-avant" : "q-entre-arriere")}>
          {etape === 0 ? (
            <>
              <h1 className="titre-lueur text-[26px]">Quel est votre projet ?</h1>
              <div data-manque={vide("projet") || undefined} className={cx("grid gap-3 rounded-carte sm:grid-cols-2", vide("projet") && "q-manque", vide("projet") && relance > 0 && "q-relance")}>
                {PROJETS.map((p) => {
                  const Icone = ICONES[p.code];
                  const choisi = r.projet === p.code;
                  return (
                    <button
                      key={p.code}
                      type="button"
                      aria-pressed={choisi}
                      onClick={() => {
                        changer({ projet: p.code });
                        window.setTimeout(() => setEtape(1), 380);
                      }}
                      className={cx("flex min-h-[84px] items-center gap-3 rounded-carte p-4 text-left transition", choisi ? "carte-phare" : "carte hover:border-green-600")}
                    >
                      <span className={cx("flex h-12 w-12 shrink-0 items-center justify-center rounded-full", choisi ? "bg-green-600 text-on-green" : "bg-green-100 text-green-700")}>
                        <Icone aria-hidden size={22} />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-titre text-[16px] font-semibold text-ink">{p.nom}</span>
                        <span className="block text-petit text-ink-muted">{p.detail}</span>
                      </span>
                      {choisi ? <Check aria-hidden size={20} className="ml-auto shrink-0 text-green-700" /> : null}
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          {etape === 1 ? (
            <>
              <h1 className="titre-lueur text-[26px]">D&apos;où partez-vous, et vers où ?</h1>
              <Question titre="Votre pays actuel" manque={vide("pays")} relance={relance}>
                <select
                  className="champ"
                  value={r.paysDepart ?? ""}
                  onChange={(e) => {
                    const p = paysDepart(e.target.value);
                    changer({ paysDepart: e.target.value || null, villeDepart: null, devise: p?.devise ?? null });
                  }}
                >
                  <option value="">Choisir un pays</option>
                  {PAYS_DEPART.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.nom}
                    </option>
                  ))}
                </select>
              </Question>
              {pays ? (
                <Question titre="Votre ville" manque={vide("ville")} relance={relance} aide="Pour vous indiquer les bureaux les plus proches.">
                  <div className="flex flex-wrap gap-2">
                    {pays.villes.map((v) => (
                      <Puce key={v} active={r.villeDepart === v} onClick={() => changer({ villeDepart: v })}>
                        {v}
                      </Puce>
                    ))}
                  </div>
                  <input
                    className="champ"
                    placeholder="Autre ville"
                    maxLength={60}
                    value={r.villeDepart && !pays.villes.includes(r.villeDepart) ? r.villeDepart : ""}
                    onChange={(e) => changer({ villeDepart: e.target.value })}
                  />
                </Question>
              ) : null}
              <Question titre="Le pays visé" manque={vide("destination")} relance={relance}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {destinations.map((d) => (
                    <Puce key={d.code} active={r.destination === d.code} onClick={() => changer({ destination: d.code })} className="justify-start">
                      <Drapeau code={d.code} />
                      <span className="truncate">{d.nom}</span>
                    </Puce>
                  ))}
                </div>
              </Question>
            </>
          ) : null}

          {etape === 2 ? (
            <>
              <h1 className="titre-lueur text-[26px]">Votre parcours jusqu&apos;ici</h1>
              <Question titre="Dernier diplôme obtenu" manque={vide("diplome")} relance={relance}>
                <div className="flex flex-wrap gap-2">
                  {DIPLOMES.map((d) => (
                    <Puce key={d.code} active={r.diplome === d.code} onClick={() => changer({ diplome: d.code })}>
                      {d.nom}
                    </Puce>
                  ))}
                </div>
              </Question>
              <Question titre="Domaine d'études ou de métier">
                <select className="champ" value={r.domaine} onChange={(e) => changer({ domaine: e.target.value })}>
                  <option value="">Choisir un domaine</option>
                  {DOMAINES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </Question>
              <Question titre="Années d'expérience professionnelle">
                <div className="flex flex-wrap gap-2">
                  {[
                    [0, "Aucune"],
                    [1, "1 an"],
                    [2, "2 ans"],
                    [3, "3 à 4 ans"],
                    [5, "5 à 9 ans"],
                    [10, "10 ans et plus"],
                  ].map(([valeur, nom]) => (
                    <Puce key={valeur} active={r.experienceAns === valeur} onClick={() => changer({ experienceAns: valeur as number })}>
                      {nom}
                    </Puce>
                  ))}
                </div>
              </Question>
              <Question titre="Langues parlées" aide="Plusieurs réponses possibles.">
                <div className="flex flex-wrap gap-2">
                  {LANGUES.map((l) => {
                    const active = r.langues.includes(l);
                    return (
                      <Puce key={l} active={active} onClick={() => changer({ langues: active ? r.langues.filter((x) => x !== l) : [...r.langues, l] })}>
                        {l}
                      </Puce>
                    );
                  })}
                </div>
              </Question>
            </>
          ) : null}

          {etape === 3 ? (
            <>
              <h1 className="titre-lueur text-[26px]">Votre situation aujourd&apos;hui</h1>
              <Question titre={"Avez-vous un passeport valide ?"} manque={vide("passeport")} relance={relance}>
                <div className="flex gap-2">
                  <Puce active={r.passeport === true} onClick={() => changer({ passeport: true })}>
                    Oui
                  </Puce>
                  <Puce active={r.passeport === false} onClick={() => changer({ passeport: false, passeportExpire: null })}>
                    Pas encore
                  </Puce>
                </div>
                {r.passeport ? (
                  <label className="flex flex-col gap-1 text-petit text-ink-muted">
                    Date de fin de validité
                    <input type="date" className="champ" value={r.passeportExpire ?? ""} onChange={(e) => changer({ passeportExpire: e.target.value || null })} />
                  </label>
                ) : null}
              </Question>
              <Question titre="Situation familiale" manque={vide("situation")} relance={relance}>
                <div className="flex flex-wrap gap-2">
                  {SITUATIONS.map((x) => (
                    <Puce key={x.code} active={r.situation === x.code} onClick={() => changer({ situation: x.code })}>
                      {x.nom}
                    </Puce>
                  ))}
                </div>
                <label className="flex items-center justify-between gap-3 text-petit text-ink-muted">
                  Enfants à charge
                  <span className="flex items-center gap-2">
                    <Bouton variante="secondaire" className="min-h-[44px] w-11 px-0" aria-label="Un enfant de moins" onClick={() => changer({ enfants: Math.max(0, r.enfants - 1) })}>
                      −
                    </Bouton>
                    <span className="montant w-6 text-center text-[16px] font-semibold text-ink">{r.enfants}</span>
                    <Bouton variante="secondaire" className="min-h-[44px] w-11 px-0" aria-label="Un enfant de plus" onClick={() => changer({ enfants: Math.min(20, r.enfants + 1) })}>
                      +
                    </Bouton>
                  </span>
                </label>
              </Question>
              <Question titre="Capital disponible pour le projet" manque={vide("capital")} relance={relance} aide="Ce que vous pouvez réellement mobiliser : épargne, aide de la famille, garant. Personne d'autre que vous ne voit ce montant.">
                <div className="flex gap-2">
                  <input
                    className="champ montant"
                    inputMode="numeric"
                    placeholder="0"
                    value={r.capital === null ? "" : new Intl.NumberFormat("fr-FR").format(r.capital)}
                    onChange={(e) => {
                      const chiffres = e.target.value.replace(/[^\d]/g, "").slice(0, 12);
                      changer({ capital: chiffres === "" ? null : Number(chiffres) });
                    }}
                  />
                  <select className="champ w-[120px] shrink-0" value={r.devise ?? deviseParDefaut} onChange={(e) => changer({ devise: e.target.value || null })} aria-label="Monnaie">
                    {[...new Set([pays?.devise ?? "XAF", "EUR"])].map((d) => (
                      <option key={d} value={d}>
                        {d === "EUR" ? "Euros" : d === "XAF" || d === "XOF" ? "FCFA" : d}
                      </option>
                    ))}
                  </select>
                </div>
                {r.capital !== null && r.devise && r.devise !== "EUR" ? (
                  <p className="montant text-petit text-green-700">{capitalEur === null ? "Taux du jour indisponible : saisissez le montant en euros." : `Soit ${ecrire(capitalEur, "EUR")}`}</p>
                ) : null}
              </Question>
            </>
          ) : null}

          {etape === 4 ? (
            <>
              <h1 className="titre-lueur text-[26px]">Votre projet est-il faisable ?</h1>
              {chargement === "en-cours" ? <Carte className="h-[180px] animate-pulse" aria-busy /> : null}
              {chargement === "erreur" ? (
                <Carte>
                  <p className="text-petit text-ink">Pas de connexion. Vérifiez votre réseau puis revenez à cet écran.</p>
                </Carte>
              ) : null}
              {chargement === "absent" ? (
                <Carte className="flex flex-col gap-2">
                  <p className="flex items-center gap-2 font-semibold text-ink">
                    <BookOpen aria-hidden size={18} /> Ce parcours est en cours de vérification
                  </p>
                  <p className="text-petit text-ink-muted">Nous ne publions un parcours qu&apos;une fois ses montants contrôlés sur les sources officielles. Créez votre compte : vous serez prévenu dès qu&apos;il est ouvert.</p>
                </Carte>
              ) : null}
              {chargement === "" && apercu && faisabilite ? <ResultatFaisabilite apercu={apercu} faisabilite={faisabilite} reponses={r} taux={s.taux} departExact={apercu.departExact} surDuree={(d) => changer({ duree: d })} /> : null}
              {chargement === "" && apercu && apercu.etapes.length ? (
                <Carte>
                  <h2 className="mb-2 text-[16px] text-ink">Votre feuille de route en {apercu.etapes.length} étapes</h2>
                  <ol className="flex flex-col gap-2">
                    {apercu.etapes.map((e) => (
                      <li key={e.ordre} className="flex items-start gap-3 text-petit text-ink">
                        <span className="montant flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-mention font-semibold text-green-700">{e.ordre}</span>
                        {e.titre}
                      </li>
                    ))}
                  </ol>
                </Carte>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      {typeof envoi === "string" && envoi && envoi !== "en-cours" ? (
        <p role="alert" className="mt-4 rounded-champ border border-danger p-3 text-petit text-danger">
          {envoi}
        </p>
      ) : null}

      <div className="mt-6 flex gap-3">
        {etape > 0 ? (
          <Bouton variante="secondaire" onClick={() => setEtape(etape - 1)} aria-label="Étape précédente" className="w-12 px-0">
            <ArrowLeft aria-hidden size={20} />
          </Bouton>
        ) : null}
        {etape < 4 ? (
          <Bouton key={`continuer-${etape}-${etapeValide(etape, r) ? "pret" : "attente"}`} className={cx("q-continuer flex-1", etapeValide(etape, r) ? "q-pret" : "opacity-80")} onClick={avancer}>
            {etape === 3 ? "Voir ma faisabilité" : "Continuer"} <ArrowRight aria-hidden size={18} />
          </Bouton>
        ) : (
          <Bouton className={cx("q-continuer flex-1", reponsesCompletes(r) && envoi !== "en-cours" && "q-pret")} disabled={envoi === "en-cours" || !reponsesCompletes(r)} onClick={terminer}>
            {envoi === "en-cours" ? "Un instant" : s.userId ? (modification ? "Enregistrer" : "Ouvrir mon tableau de bord") : "Garder mon plan"}
            <ArrowRight aria-hidden size={18} />
          </Bouton>
        )}
      </div>
      {etape === 4 && !s.userId ? <p className="mt-2 text-center text-mention text-ink-muted">Votre nom, votre e-mail et votre numéro WhatsApp suffisent. Votre compte sert aussi sur Smart Book.</p> : null}

      {/* Tunnel du 16/11/2026 : nom + e-mail, compte créé tout seul, puis le groupe WhatsApp. */}
      <Feuille ouverte={connexion} surFermeture={() => setConnexion(false)} titre="Gardez votre plan" description="Votre nom, votre e-mail et votre numéro WhatsApp suffisent : votre espace s'ouvre tout de suite. Un seul compte pour tous les Smart.">
        <EntreeRapide
          bouton="Ouvrir mon plan"
          surEntree={(nouveau) => {
            setConnexion(false);
            // Frank (18/11/2026) : le dossier est gardé et l'accès offert ouvert tout de suite, sans détour par le groupe.
            void (nouveau ? ouvrirCadeau().catch(() => undefined) : Promise.resolve())
              .then(() => s.enregistrer())
              .finally(() => routeur.push("/accueil"));
          }}
        />
      </Feuille>
    </main>
  );
}

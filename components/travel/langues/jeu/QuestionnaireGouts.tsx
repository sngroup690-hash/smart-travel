"use client";

// Le court questionnaire de goûts : langue, niveau ressenti, centres d'intérêt, minutes par jour.
// Quatre petites étapes, une question par écran.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { Badge, Bouton, Carte, Progression, cx } from "@/components/ui/base";
import { FICHES_LANGUES, GOUTS, languesPour } from "@/lib/travel/langues/jeu/contenu";
import { objectifDe } from "@/lib/travel/langues/jeu/regles";
import { LANGUES_JEU, MINUTES, type EtatJeu, type Gouts, type LangueJeu, type Minutes, type NiveauRessenti } from "@/lib/travel/langues/jeu/types";
import { destination as trouverDestination } from "@/lib/travel/pays";
import { Drapeau } from "../../Drapeau";
import { useSession } from "../../Session";
import { useJeu } from "./FournisseurJeu";
import { ICONES_THEMES } from "./outils";

const NIVEAUX: { code: NiveauRessenti; nom: string; detail: string }[] = [
  { code: "DEBUTANT", nom: "Je débute", detail: "Je ne connais presque rien." },
  { code: "BASES", nom: "J'ai quelques bases", detail: "Je comprends des mots et des phrases simples." },
  { code: "MOYEN", nom: "Je me débrouille", detail: "Je peux tenir une petite conversation." },
  { code: "AVANCE", nom: "Je suis à l'aise", detail: "Je veux surtout enrichir mon vocabulaire." },
];

const NIVEAUX_FRANCAIS: Record<NiveauRessenti, string> = {
  DEBUTANT: "Je veux revoir les bases du français écrit.",
  BASES: "Je parle bien, mais je doute à l'écrit.",
  MOYEN: "Je vise un bon score au TCF ou au TEF.",
  AVANCE: "Je veux les expressions et le français soigné.",
};

function Choix({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={actif}
      onClick={onClick}
      className={cx("flex min-h-[60px] w-full items-center gap-3 rounded-champ border p-3 text-left transition-colors", actif ? "border-green-600 bg-green-100" : "border-line bg-white hover:border-green-600")}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <span aria-hidden className={cx("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", actif ? "border-green-600 bg-green-600 text-on-green" : "border-line")}>
        {actif ? <Check size={14} /> : null}
      </span>
    </button>
  );
}

/** Le questionnaire attend l'état de la personne : ouvert pour changer ses goûts, il arrive déjà rempli. */
export function QuestionnaireGouts() {
  const { etat, chargement, relire } = useJeu();
  if (!etat) {
    return (
      <Carte>
        <p className="text-petit text-ink">{chargement === "erreur" ? "Pas de connexion. Vos goûts s'afficheront dès le retour du réseau." : "Ouverture de vos goûts…"}</p>
        {chargement === "erreur" ? (
          <Bouton variante="secondaire" className="mt-3" onClick={relire}>
            Réessayer
          </Bouton>
        ) : null}
      </Carte>
    );
  }
  return <Formulaire etat={etat} />;
}

function Formulaire({ etat }: { etat: EtatJeu }) {
  const s = useSession();
  const routeur = useRouter();
  const { poser } = useJeu();
  const code = etat.destination ?? s.reponses.destination ?? null;
  const pays = trouverDestination(code);
  const conseillees = languesPour(code).map((l) => l.code);
  const deja = etat.gouts;

  const [etape, setEtape] = useState(1);
  const [langue, setLangue] = useState<LangueJeu | null>(deja?.langue ?? conseillees[0] ?? null);
  // Le menu « Apprendre l'anglais » ouvre ce questionnaire avec ?langue=en (Frank, 18/11/2026 : l'anglais mis en avant).
  useEffect(() => {
    const voulue = new URLSearchParams(window.location.search).get("langue");
    if (voulue && (LANGUES_JEU as readonly string[]).includes(voulue)) setLangue(voulue as LangueJeu);
  }, []);
  const [niveau, setNiveau] = useState<NiveauRessenti | null>(deja?.niveau ?? null);
  const [gouts, setGouts] = useState<string[]>(deja?.gouts ?? []);
  const [minutes, setMinutes] = useState<Minutes | null>(deja?.minutes ?? null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  const basculer = (g: string) => setGouts((liste) => (liste.includes(g) ? liste.filter((x) => x !== g) : liste.length >= 6 ? liste : [...liste, g]));
  const pret = etape === 1 ? langue !== null : etape === 2 ? niveau !== null : etape === 3 ? gouts.length >= 1 : minutes !== null;

  async function terminer() {
    if (!langue || !niveau || !minutes || gouts.length < 1) return;
    const choix: Gouts = { langue, niveau, minutes, gouts };
    setEnvoi(true);
    setErreur("");
    try {
      const { enregistrerGouts } = await import("@/lib/travel/langues/jeu/base");
      poser(await enregistrerGouts(choix));
      routeur.replace("/langues/jeu");
    } catch (e) {
      const { messageJeu } = await import("@/lib/travel/langues/jeu/base");
      setErreur(messageJeu(e));
      setEnvoi(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        {etape > 1 ? (
          <button type="button" onClick={() => setEtape(etape - 1)} aria-label="Question précédente" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink">
            <ArrowLeft aria-hidden size={18} />
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-mention text-ink-muted">Question {etape} sur 4</p>
          <Progression valeur={etape / 4} couleur="vert" libelle={`Question ${etape} sur 4`} />
        </div>
      </div>

      {etape === 1 ? (
        <section className="flex flex-col gap-3">
          <h1 className="titre-lueur text-[24px]">Quelle langue voulez-vous apprendre ?</h1>
          {pays && conseillees.length ? <p className="text-petit text-ink-muted">Pour votre projet ({pays.nom}), nous vous conseillons la langue marquée ci-dessous. Vous restez libre de votre choix.</p> : null}
          <div role="radiogroup" aria-label="Langue" className="flex flex-col gap-2">
            {FICHES_LANGUES.map((l) => (
              <Choix key={l.code} actif={langue === l.code} onClick={() => setLangue(l.code)}>
                <span className="flex flex-wrap items-center gap-2">
                  <Drapeau code={l.pays} taille={18} />
                  <span className="font-titre text-[16px] font-semibold text-ink">{l.nom}</span>
                  {conseillees.includes(l.code) ? <Badge ton="vert">Conseillée</Badge> : null}
                </span>
                {l.code === "fr" ? <span className="mt-0.5 block text-mention text-ink-muted">Expressions, français soigné, mots de France, du Québec et de Belgique.</span> : null}
              </Choix>
            ))}
          </div>
        </section>
      ) : null}

      {etape === 2 ? (
        <section className="flex flex-col gap-3">
          <h1 className="titre-lueur text-[24px]">Où en êtes-vous ?</h1>
          <p className="text-petit text-ink-muted">Répondez comme vous le sentez : le jeu s&apos;ajuste ensuite à vos réponses.</p>
          <div role="radiogroup" aria-label="Niveau" className="flex flex-col gap-2">
            {NIVEAUX.map((n) => (
              <Choix key={n.code} actif={niveau === n.code} onClick={() => setNiveau(n.code)}>
                <span className="block font-semibold text-ink">{n.nom}</span>
                <span className="block text-mention text-ink-muted">{langue === "fr" ? NIVEAUX_FRANCAIS[n.code] : n.detail}</span>
              </Choix>
            ))}
          </div>
        </section>
      ) : null}

      {etape === 3 ? (
        <section className="flex flex-col gap-3">
          <h1 className="titre-lueur text-[24px]">Qu&apos;est-ce qui vous plaît ?</h1>
          <p className="text-petit text-ink-muted">Vos missions parleront de ce que vous aimez, et des situations de votre départ. Choisissez-en deux ou plus (six au maximum).</p>
          <div className="grid grid-cols-2 gap-2">
            {GOUTS.map((g) => {
              const Icone = ICONES_THEMES[g.code];
              const actif = gouts.includes(g.code);
              return (
                <button
                  key={g.code}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => basculer(g.code)}
                  className={cx("flex min-h-[76px] flex-col items-start justify-center gap-1 rounded-champ border p-3 text-left transition-colors", actif ? "border-green-600 bg-green-100" : "border-line bg-white hover:border-green-600")}
                >
                  <span className="flex items-center gap-2">
                    {Icone ? <Icone aria-hidden size={18} className={actif ? "text-green-700" : "text-ink-muted"} /> : null}
                    <span className="text-petit font-semibold text-ink">{g.nom}</span>
                  </span>
                  <span className="text-mention text-ink-muted">{g.detail}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {etape === 4 ? (
        <section className="flex flex-col gap-3">
          <h1 className="titre-lueur text-[24px]">Combien de temps par jour ?</h1>
          <p className="text-petit text-ink-muted">Mieux vaut peu chaque jour que beaucoup une fois par semaine. Vous pourrez changer plus tard.</p>
          <div role="radiogroup" aria-label="Temps par jour" className="flex flex-col gap-2">
            {MINUTES.map((m) => (
              <Choix key={m} actif={minutes === m} onClick={() => setMinutes(m)}>
                <span className="block font-semibold text-ink">
                  <span className="montant">{m}</span> minutes
                </span>
                <span className="block text-mention text-ink-muted">
                  {objectifDe(m)} petites missions par jour{m === 5 ? " : parfait pour commencer." : m === 10 ? " : un bon rythme." : " : pour avancer vite."}
                </span>
              </Choix>
            ))}
          </div>
        </section>
      ) : null}

      {erreur ? (
        <Carte>
          <p role="alert" className="text-petit text-ink">{erreur}</p>
        </Carte>
      ) : null}

      {etape < 4 ? (
        <Bouton disabled={!pret} onClick={() => setEtape(etape + 1)}>
          Continuer
        </Bouton>
      ) : (
        <Bouton disabled={!pret || envoi} onClick={terminer}>
          {envoi ? "Un instant…" : deja ? "Enregistrer" : "Commencer à jouer"}
        </Bouton>
      )}
    </div>
  );
}

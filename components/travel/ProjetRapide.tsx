"use client";

// Entrée rapide dans la plateforme (Frank, 13/12/2026 : « on ne doit pas revenir au questionnaire à chaque fois, c'est
// long ; la personne doit être dans la plateforme, et plus elle avance, plus on lui demande ses informations »).
// Deux choix seulement : le projet et le pays visé. Le pays de départ vient de l'indicatif du numéro WhatsApp.
// Le profil est créé tout de suite ; diplôme, passeport, budget… se complètent plus tard (Profil → Mon projet).

import { useState } from "react";
import { ArrowRight, Briefcase, Camera, GraduationCap, Languages } from "lucide-react";
import { Logo } from "./Coque";
import { Drapeau } from "./Drapeau";
import { useSession } from "./Session";
import { DESTINATIONS, PAYS_DEPART, PROJETS } from "@/lib/travel/pays";
import { INDICATIFS } from "@/lib/travel/contact";
import type { Projet } from "@/lib/travel/types";

const ICONES: Record<Projet, typeof Briefcase> = { ETUDES: GraduationCap, TRAVAIL: Briefcase, LANGUE: Languages, TOURISME: Camera };

/** Le pays de départ d'après l'indicatif du numéro (« +237… » → CM), sinon le Cameroun. */
function paysDuNumero(numero: string): string {
  const chiffres = numero.replace(/\D/g, "");
  const trouve = [...INDICATIFS].sort((a, b) => b.indicatif.length - a.indicatif.length).find((i) => chiffres.startsWith(i.indicatif));
  return trouve && PAYS_DEPART.some((p) => p.code === trouve.code) ? trouve.code : "CM";
}

export function ProjetRapide() {
  const s = useSession();
  const [projet, setProjet] = useState<Projet | null>(s.reponses.projet);
  const [destination, setDestination] = useState<string | null>(s.reponses.destination);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const prenom = (s.nomCompte || s.nom || "").split(" ")[0];

  async function entrer() {
    if (!projet || !destination) return;
    setEnCours(true);
    setErreur("");
    const paysDepart = s.reponses.paysDepart ?? paysDuNumero(s.telephone || s.telephoneCompte || "");
    const depart = PAYS_DEPART.find((p) => p.code === paysDepart);
    const r = { ...s.reponses, projet, destination, paysDepart, villeDepart: s.reponses.villeDepart ?? "", devise: s.reponses.devise ?? depart?.devise ?? null };
    s.changer(r);
    const probleme = await s.enregistrer(r, { partiel: true });
    setEnCours(false);
    if (probleme) setErreur(probleme);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col gap-5 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pt-8">
      <div className="flex items-center gap-3">
        <Logo taille={44} />
        <div>
          <p className="text-petit text-ink-muted">{prenom ? `Bienvenue ${prenom}` : "Bienvenue"}</p>
          <h1 className="font-titre text-[22px] font-bold leading-tight text-ink">Deux choix, et vous êtes dedans</h1>
        </div>
      </div>

      <section aria-labelledby="q-projet">
        <h2 id="q-projet" className="mb-2 text-[15px] font-semibold text-ink">Votre projet</h2>
        <div className="grid grid-cols-2 gap-2">
          {PROJETS.map((p) => {
            const Icone = ICONES[p.code];
            const oui = projet === p.code;
            return (
              <button key={p.code} type="button" aria-pressed={oui} onClick={() => setProjet(p.code)}
                className={`touche flex min-h-[64px] items-center gap-2 rounded-champ border px-3 py-2 text-left text-[15px] font-semibold ${oui ? "border-green-600 bg-green-100 text-green-700" : "border-line text-ink"}`}>
                <Icone aria-hidden size={20} className="shrink-0" /> {p.nom}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="q-pays">
        <h2 id="q-pays" className="mb-2 text-[15px] font-semibold text-ink">Le pays qui vous intéresse</h2>
        <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-3">
          {DESTINATIONS.map((d) => {
            const oui = destination === d.code;
            return (
              <button key={d.code} type="button" aria-pressed={oui} onClick={() => setDestination(d.code)}
                className={`touche flex min-h-[52px] items-center gap-2 rounded-champ border px-3 text-left text-[14px] font-semibold ${oui ? "border-green-600 bg-green-100 text-green-700" : "border-line text-ink"}`}>
                <Drapeau code={d.code} /> <span className="truncate">{d.nom}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-mention text-ink-muted">Vous pourrez changer de pays quand vous voulez.</p>
      </section>

      {erreur ? <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">{erreur}</p> : null}

      <div className="sticky bottom-0 -mx-4 mt-auto bg-bg px-4 pb-2 pt-3 backdrop-blur">
        <button type="button" onClick={() => void entrer()} disabled={!projet || !destination || enCours}
          className="bouton-vert inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-champ px-5 text-[17px] font-semibold disabled:opacity-50">
          {enCours ? "Un instant" : "Entrer dans mon espace"} <ArrowRight aria-hidden size={20} />
        </button>
      </div>
    </main>
  );
}

"use client";

// Le conseiller IA : la personne pose ses questions sur son projet de départ.
// Les réponses viennent du relais, qui lit son parcours dans la base et contrôle chaque chiffre.
// La discussion reste dans le téléphone : rien n'est gardé sur nos serveurs.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Scale, Send, ShieldAlert, Trash2 } from "lucide-react";
import { Carte, cx } from "@/components/ui/base";
import { cleHistorique, dateCourte, hoteDe, MESSAGES_GARDES, nettoyerHistorique, nettoyerSources, pourRelais, questionsSuggerees, type MessageConseiller } from "@/lib/travel/conseiller";
import { destination as trouverDestination, nomProjet } from "@/lib/travel/pays";
import { useSession } from "./Session";
import { useFeuille } from "./useFeuille";

type Reponse = { reponse?: string; erreur?: string; sources?: unknown; alerte?: boolean; prudent?: boolean; restant?: number; abonnement?: boolean; profil?: boolean; verifieLe?: string | null };
type Suite = "" | "abonnement" | "profil";

export function Conseiller() {
  const s = useSession();
  const { feuille } = useFeuille();
  const [messages, setMessages] = useState<MessageConseiller[]>([]);
  const [relu, setRelu] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [restant, setRestant] = useState<number | null>(null);
  const [suite, setSuite] = useState<Suite>("");

  const idees = useMemo(() => questionsSuggerees(s.reponses, feuille?.etapes ?? []), [s.reponses, feuille]);
  const nomDestination = trouverDestination(s.reponses.destination)?.nom;

  // La discussion gardée dans ce téléphone, pour ce compte.
  useEffect(() => {
    if (!s.userId) return;
    try {
      setMessages(nettoyerHistorique(JSON.parse(localStorage.getItem(cleHistorique(s.userId)) ?? "[]")));
    } catch {
      setMessages([]);
    }
    setRelu(true);
  }, [s.userId]);

  useEffect(() => {
    if (!s.userId || !relu) return;
    try {
      localStorage.setItem(cleHistorique(s.userId), JSON.stringify(messages.slice(-MESSAGES_GARDES)));
    } catch {
      // Stockage refusé (navigation privée) : la discussion reste à l'écran le temps de la visite.
    }
  }, [messages, relu, s.userId]);

  async function envoyer(texte: string) {
    const question = texte.trim();
    if (question.length < 2 || enCours) return;
    setErreur("");
    setSuite("");
    setSaisie("");
    const avant = messages;
    setMessages([...avant, { role: "user", content: question }]);
    setEnCours(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data } = await (await supabase()).auth.getSession();
      const jeton = data.session?.access_token;
      if (!jeton) throw new Error("Votre connexion a expiré. Reconnectez-vous dans Profil.");
      const r = await fetch("/api/conseiller", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jeton, question, historique: pourRelais(avant) }),
      });
      const rep = (await r.json().catch(() => null)) as Reponse | null;
      if (typeof rep?.restant === "number") setRestant(rep.restant);
      if (r.status === 429 && rep?.abonnement === false) setSuite("abonnement");
      if (r.status === 409 && rep?.profil === false) setSuite("profil");
      if (r.status === 401) throw new Error("Votre connexion a expiré. Reconnectez-vous dans Profil.");
      if (!r.ok || !rep?.reponse) throw new Error(rep?.erreur || "Le conseiller n'a pas pu répondre. Réessayez.");
      const sources = nettoyerSources(rep.sources);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: String(rep.reponse), ...(sources.length ? { sources } : {}), ...(rep.alerte ? { alerte: true } : {}), ...(rep.prudent ? { prudent: true } : {}), verifieLe: rep.verifieLe ?? null },
      ]);
    } catch (e) {
      // La question revient dans la case pour pouvoir la renvoyer.
      setMessages(avant);
      setSaisie(question);
      setErreur(e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : "Pas de connexion. Vérifiez votre réseau puis réessayez.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <VueConseiller
      parcours={s.reponses.projet && nomDestination ? `${nomProjet(s.reponses.projet)} · ${nomDestination}` : "Votre projet de départ"}
      messages={messages}
      idees={idees}
      saisie={saisie}
      surSaisie={setSaisie}
      enCours={enCours}
      erreur={erreur}
      suite={suite}
      restant={restant}
      surEnvoi={(q) => void envoyer(q)}
      surEffacer={() => {
        setMessages([]);
        setErreur("");
        setSuite("");
      }}
    />
  );
}

/** L'écran seul, sans compte ni réseau : ce qui s'affiche pour un état donné de la discussion. */
export function VueConseiller({
  parcours,
  messages,
  idees,
  saisie,
  surSaisie,
  enCours,
  erreur,
  suite,
  restant,
  surEnvoi,
  surEffacer,
}: {
  parcours: string;
  messages: MessageConseiller[];
  idees: string[];
  saisie: string;
  surSaisie: (texte: string) => void;
  enCours: boolean;
  erreur: string;
  suite: Suite;
  restant: number | null;
  surEnvoi: (question: string) => void;
  surEffacer: () => void;
}) {
  const bas = useRef<HTMLDivElement>(null);
  const dejaPosees = new Set(messages.filter((m) => m.role === "user").map((m) => m.content));
  const autres = idees.filter((q) => !dejaPosees.has(q)).slice(0, 3);

  useEffect(() => {
    if (messages.length || enCours) bas.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, enCours]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">{parcours}</p>
        <h1 className="titre-lueur text-[26px]">Votre conseiller</h1>
        <p className="mt-1 text-petit text-ink-muted">Posez vos questions : il connaît votre parcours, vos étapes et les montants vérifiés sur les sources officielles.</p>
      </div>

      <div className="flex items-start gap-3 rounded-champ border border-line bg-white p-3">
        <Scale aria-hidden size={20} className="mt-0.5 shrink-0 text-green-700" />
        <p className="text-petit text-ink-muted">
          <span className="font-semibold text-ink">Ni un avocat, ni un consulat.</span> Le conseiller vous aide à préparer votre dossier. Il ne promet aucun visa : la décision appartient au consulat. Pour un cas juridique, voyez un
          professionnel agréé.
        </p>
      </div>

      <Carte className="flex flex-col gap-3">
        {messages.length === 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-petit text-ink-muted">Par exemple :</p>
            {idees.map((idee) => (
              <button
                key={idee}
                type="button"
                disabled={enCours}
                onClick={() => surEnvoi(idee)}
                className="min-h-[46px] rounded-champ border border-line bg-white px-3 py-2 text-left text-[15px] text-ink transition hover:border-green-600 disabled:opacity-45"
              >
                {idee}
              </button>
            ))}
          </div>
        ) : (
          <ul className="flex flex-col gap-3" aria-live="polite">
            {messages.map((m, i) => (
              <li key={i} className={cx("flex max-w-[92%] flex-col gap-2", m.role === "user" ? "self-end" : "self-start")}>
                <div
                  className={cx(
                    "whitespace-pre-wrap break-words rounded-carte px-3 py-2 text-[15px] leading-relaxed",
                    m.role === "user" ? "bg-green-700 text-on-green" : m.alerte ? "border border-danger bg-white text-ink" : "border border-line bg-bg text-ink",
                  )}
                >
                  {m.alerte ? (
                    <span className="mb-1 flex items-center gap-1 text-petit font-semibold text-danger">
                      <ShieldAlert aria-hidden size={16} /> À ne pas faire
                    </span>
                  ) : null}
                  {m.prudent ? <span className="mb-1 block text-mention font-semibold text-ink-muted">Réponse recopiée de la base, sans interprétation</span> : null}
                  {m.content}
                </div>
                {m.role === "assistant" && m.sources?.length ? (
                  <div className="flex flex-col gap-1 pl-1">
                    <p className="text-mention font-semibold text-ink-muted">Sources{dateCourte(m.verifieLe) ? ` (faits contrôlés le ${dateCourte(m.verifieLe)})` : ""}</p>
                    <ul className="flex flex-wrap gap-2">
                      {m.sources.map((source) => (
                        <li key={source.url} className="min-w-0 max-w-full">
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] max-w-full items-center gap-1 rounded-full border border-line bg-white px-3 text-mention font-medium text-green-700 hover:border-green-600"
                          >
                            <span className="truncate">
                              {source.titre} · {hoteDe(source.url)}
                            </span>
                            <ArrowUpRight aria-hidden size={14} className="shrink-0" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </li>
            ))}
            {enCours ? <li className="self-start rounded-carte border border-line bg-bg px-3 py-2 text-[15px] text-ink-muted">Le conseiller vérifie les faits et écrit</li> : null}
          </ul>
        )}

        {messages.length > 0 && !enCours && autres.length ? (
          <div className="flex flex-wrap gap-2">
            {autres.map((idee) => (
              <button
                key={idee}
                type="button"
                onClick={() => surEnvoi(idee)}
                className="min-h-[40px] max-w-full rounded-full border border-line bg-white px-3 py-1 text-left text-petit text-ink-muted transition hover:border-green-600 hover:text-ink"
              >
                {idee}
              </button>
            ))}
          </div>
        ) : null}

        {erreur ? (
          <p role="alert" className="rounded-champ border border-danger p-3 text-petit text-danger">
            {erreur}
          </p>
        ) : null}

        {suite === "abonnement" ? (
          <Link href="/abonnement" className="bouton-or inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            Voir l&apos;abonnement
          </Link>
        ) : null}
        {suite === "profil" ? (
          <Link href="/projet" className="bouton-vert inline-flex min-h-[46px] items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
            Répondre au questionnaire
          </Link>
        ) : null}

        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            surEnvoi(saisie);
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Votre question au conseiller</span>
            <textarea
              rows={2}
              maxLength={1000}
              value={saisie}
              onChange={(e) => surSaisie(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  surEnvoi(saisie);
                }
              }}
              placeholder="Écrivez votre question"
              className="w-full resize-none rounded-champ border border-line bg-white px-3 py-2 text-[16px] text-ink outline-none focus:border-green-600"
            />
          </label>
          <button
            type="submit"
            aria-label="Envoyer la question"
            disabled={enCours || saisie.trim().length < 2}
            className="bouton-vert flex h-12 w-12 shrink-0 items-center justify-center rounded-champ disabled:opacity-45"
          >
            <Send aria-hidden size={20} />
          </button>
        </form>

        {restant !== null || messages.length ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="montant text-mention text-ink-muted">
              {restant === null ? "" : restant > 0 ? `Il vous reste ${restant} question${restant > 1 ? "s" : ""} aujourd'hui.` : "Vous avez posé toutes vos questions du jour."}
            </p>
            {messages.length ? (
              <button type="button" onClick={surEffacer} className="inline-flex min-h-[40px] items-center gap-1 rounded-champ px-2 text-mention font-medium text-ink-muted hover:text-ink">
                <Trash2 aria-hidden size={14} /> Effacer la discussion
              </button>
            ) : null}
          </div>
        ) : null}
        <div ref={bas} />
      </Carte>

      <p className="text-mention text-ink-muted">
        Votre question est envoyée à un service d&apos;intelligence artificielle avec votre projet (pays, diplôme, épargne déclarée), jamais votre nom, votre e-mail ni votre téléphone. Rien n&apos;est gardé sur nos serveurs : la
        discussion reste dans ce téléphone. Les montants, les délais et les conditions viennent de la base Smart TRAVEL, avec leur source ; les conseils pratiques viennent des guides de Frank Simo. Avant de payer ou de déposer,
        relisez toujours la source officielle.
      </p>
    </div>
  );
}

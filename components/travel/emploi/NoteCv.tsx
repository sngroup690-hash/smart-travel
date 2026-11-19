"use client";

// « Votre CV correspond à 62 % à cette offre ; ajoutez ces 3 mots », avec la correction en un clic (Frank, 19/11/2026).
// Le CV est lu une fois par visite ; la correction est enregistrée tout de suite dans « Mon CV ».
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, FileText, Loader2, Sparkles } from "lucide-react";
import { cx } from "@/components/ui/base";
import type { Cv } from "@/lib/travel/cv";
import { enregistrerCv, lireCv } from "@/lib/travel/emploi";
import { ajouterCompetences, noterCv, reprendreTitre } from "@/lib/travel/note-cv";
import { useSession } from "../Session";

let cvEnMemoire: Promise<Cv | null> | null = null;
const lireCvUneFois = () => (cvEnMemoire ??= lireCv().catch(() => null));

export function NoteCv({ motsCles, titre }: { motsCles: string[]; titre: string }) {
  const s = useSession();
  const [cv, setCv] = useState<Cv | null | undefined>(undefined);
  const [enCours, setEnCours] = useState(false);
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (!s.userId) return;
    let vivant = true;
    void lireCvUneFois().then((c) => vivant && setCv(c));
    return () => {
      vivant = false;
    };
  }, [s.userId]);

  if (!s.userId || cv === undefined || !motsCles.length) return null;
  if (cv === null)
    return (
      <Link href="/emploi?onglet=cv" className="flex min-h-[48px] items-center gap-2 rounded-champ border border-green-600/40 bg-green-50 px-3 text-petit font-semibold text-green-700">
        <FileText aria-hidden size={16} /> Remplissez votre CV : Smart Travel vous dira à quel point il correspond à chaque offre.
      </Link>
    );

  const note = noterCv(cv, motsCles, titre);
  const aAjouter = note.manquants.slice(0, 3);
  const couleur = note.pourcent >= 70 ? "bg-green-600" : note.pourcent >= 45 ? "bg-[#e0a800]" : "bg-red-500";

  async function corriger(nouveau: Cv, message: string) {
    if (!s.userId) return;
    setEnCours(true);
    setInfo("");
    try {
      await enregistrerCv(s.userId, nouveau);
      cvEnMemoire = Promise.resolve(nouveau);
      setCv(nouveau);
      setInfo(message);
    } catch {
      setInfo("Le CV n'a pas pu être enregistré. Réessayez dans un instant.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-champ border border-green-600/30 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-petit font-semibold text-ink">Votre CV correspond à cette offre</p>
        <span className="montant font-titre text-[22px] font-bold text-ink">{note.pourcent} %</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-green-50" aria-hidden>
        <div className={cx("h-full rounded-full transition-all", couleur)} style={{ width: `${note.pourcent}%` }} />
      </div>
      {aAjouter.length ? (
        <>
          <p className="text-petit text-ink-muted">
            Ajoutez {aAjouter.length > 1 ? `ces ${aAjouter.length} mots` : "ce mot"} de l&apos;annonce à votre CV, seulement s&apos;ils sont vrais pour vous :{" "}
            <span className="font-semibold text-ink">{aAjouter.join(", ")}</span>.
          </p>
          <button
            type="button"
            disabled={enCours}
            onClick={() => corriger(ajouterCompetences(cv, aAjouter), `Ajouté à vos compétences : ${aAjouter.join(", ")}. Relisez-les dans « Mon CV ».`)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-champ bg-green-600 px-3 text-petit font-semibold text-[#ffffff] disabled:opacity-60"
          >
            {enCours ? <Loader2 aria-hidden size={16} className="animate-spin" /> : <Sparkles aria-hidden size={16} />} Ajouter à mes compétences
          </button>
        </>
      ) : (
        <p className="flex items-center gap-1.5 text-petit text-green-700">
          <Check aria-hidden size={16} /> Tous les mots importants de l&apos;annonce sont déjà dans votre CV.
        </p>
      )}
      {!note.titreRepris && titre.trim() ? (
        <button
          type="button"
          disabled={enCours}
          onClick={() => corriger(reprendreTitre(cv, titre), `Le titre de votre CV est maintenant « ${titre.trim()} ».`)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-champ border border-green-600 px-3 text-petit font-semibold text-green-700 disabled:opacity-60"
        >
          Mettre « {titre.trim().slice(0, 60)} » en titre de mon CV
        </button>
      ) : null}
      {info ? (
        <p role="status" className="text-mention text-ink-muted">
          {info}
        </p>
      ) : null}
    </div>
  );
}

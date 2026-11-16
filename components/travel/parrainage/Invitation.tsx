"use client";

// La page où arrive une personne invitée : on garde le code dans son téléphone, puis on l'envoie s'inscrire.
// Le code est rattaché à son compte dès que son profil existe (voir LierParrainage).

import { useEffect } from "react";
import Link from "next/link";
import { BookOpen, ListChecks, MapPinned, ShieldCheck } from "lucide-react";
import { codeValide, garderCode } from "@/lib/travel/parrainage";

const POINTS = [
  { Icone: ListChecks, texte: "Votre feuille de route, étape par étape, du passeport au visa." },
  { Icone: ShieldCheck, texte: "Des montants officiels, chacun avec sa source." },
  { Icone: BookOpen, texte: "Un guide pour chaque pays, et une académie de langues." },
  { Icone: MapPinned, texte: "Les adresses utiles près de chez vous." },
];

export function Invitation({ code }: { code: string }) {
  const valide = codeValide(code);

  useEffect(() => {
    if (valide) garderCode(code);
  }, [code, valide]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col gap-2">
        <p className="text-petit font-semibold text-green-700">Smart TRAVEL</p>
        <h1 className="titre-lueur text-[28px] leading-tight">{valide ? "Un proche vous invite à préparer votre départ" : "Préparez votre départ à l'étranger"}</h1>
        <p className="text-petit leading-relaxed text-ink-muted">Études, travail ou voyage : Smart TRAVEL vous dit ce qui est possible, ce que cela coûte vraiment et quoi faire, dans l&apos;ordre. Essai gratuit de 7 jours.</p>
      </div>
      <ul className="flex flex-col gap-3">
        {POINTS.map(({ Icone, texte }) => (
          <li key={texte} className="carte flex items-center gap-3 rounded-carte p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
              <Icone aria-hidden size={18} />
            </span>
            <span className="text-petit text-ink">{texte}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <Link href="/bienvenue" className="bouton-vert inline-flex min-h-[52px] items-center justify-center rounded-champ px-4 text-[16px] font-semibold">
          Commencer gratuitement
        </Link>
        <Link href="/accueil" className="inline-flex min-h-[44px] items-center justify-center text-petit font-semibold text-green-700">
          J&apos;ai déjà un compte
        </Link>
      </div>
      <p className="text-center text-mention text-ink-muted">Smart TRAVEL vous aide à préparer votre dossier : ni ambassade ni cabinet d&apos;avocats, aucun visa n&apos;est garanti.</p>
    </main>
  );
}

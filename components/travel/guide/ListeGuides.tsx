"use client";

// La bibliothèque des guides : une carte par destination, celle du projet de la personne en premier.

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, Lock } from "lucide-react";
import { Badge, Bouton, Carte } from "@/components/ui/base";
import { adresseGuide, duPays, lireGuides, type ListeGuides as Liste } from "@/lib/travel/guide";
import { Drapeau } from "../Drapeau";
import { useSession } from "../Session";
import { CarteVerrou } from "./elements";

export function ListeGuides() {
  const s = useSession();
  const [liste, setListe] = useState<Liste | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [tour, setTour] = useState(0);

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    setEtat("en-cours");
    lireGuides()
      .then((l) => {
        if (!vivant) return;
        setListe(l);
        setEtat(l ? "" : "erreur");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [s.userId, s.profilEnLigne, tour]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="flex items-center gap-2 text-petit text-ink-muted">
          <BookOpen aria-hidden size={16} /> Guides des destinations
        </p>
        <h1 className="titre-lueur text-[24px]">Un guide pour chaque pays</h1>
        <p className="mt-1 text-petit leading-relaxed text-ink-muted">
          Les visas, le budget, chaque étape, l&apos;installation, le travail, les pièges à éviter et les conseils de Frank Simo, avec la source officielle de chaque chiffre.
        </p>
      </div>

      {!liste ? (
        <Carte>
          <p className="text-petit text-ink">{etat === "erreur" ? "Pas de connexion. Les guides s'afficheront dès le retour du réseau." : "Ouverture des guides…"}</p>
          {etat === "erreur" ? (
            <Bouton variante="secondaire" className="mt-3" onClick={() => setTour((t) => t + 1)}>
              Réessayer
            </Bouton>
          ) : null}
        </Carte>
      ) : (
        <>
          {!liste.ouvert ? <CarteVerrou formule={liste.formule} nomGuide="Chaque guide" /> : null}
          {liste.ouvert && liste.acces === "ESSAI" ? (
            <p className="rounded-champ border border-line bg-white p-3 text-mention leading-relaxed text-ink-muted">
              Pendant votre essai gratuit, tous les guides sont ouverts. Ensuite, ils sont réservés à la formule {liste.formule?.nom ?? "Complet"}.
            </p>
          ) : null}
          <ul className="flex flex-col gap-2">
            {liste.destinations.map((d) => (
              <li key={d.code}>
                <Link href={`/guide/${adresseGuide(d.code)}`} className={liste.maDestination === d.code ? "carte-phare flex items-center gap-3 rounded-carte p-4" : "carte flex items-center gap-3 rounded-carte p-4 transition-colors hover:border-green-600"}>
                  <Drapeau code={d.code} taille={24} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-titre text-[16px] font-semibold text-ink">Le guide {duPays(d.code, d.nom)}</span>
                      {liste.maDestination === d.code ? <Badge ton="vert">Votre destination</Badge> : null}
                    </span>
                    <span className="mt-0.5 block text-mention text-ink-muted">
                      {d.parcours} parcours · {d.etapes} étapes{d.conseils ? ` · ${d.conseils} conseils de Frank` : ""}
                    </span>
                  </span>
                  {liste.ouvert ? <ChevronRight aria-hidden size={20} className="shrink-0 text-ink-muted" /> : <Lock aria-hidden size={18} className="shrink-0 text-ink-muted" />}
                </Link>
              </li>
            ))}
          </ul>
          {!liste.ouvert ? <p className="text-center text-mention text-ink-muted">Le premier chapitre de chaque guide reste ouvert à tous.</p> : null}
        </>
      )}
    </div>
  );
}

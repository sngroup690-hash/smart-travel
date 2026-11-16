"use client";

// Contenu du site : parcours, démarches locales, offres d'emploi, conseils tirés des livres.

import { useEffect, useState } from "react";
import { BookOpen, Briefcase, GraduationCap, MapPinned, Route } from "lucide-react";
import { Puce } from "@/components/ui/base";
import { lireContenu } from "@/lib/travel/admin-base";
import { Attente, Refus, TitrePage, useChargement } from "./briques";
import { ListeOffres } from "./ContenuOffres";
import { ListeOpportunites } from "./ContenuOpportunites";
import { ListeDemarches, ListeParcours } from "./ContenuParcours";
import { ListeSavoir } from "./ContenuSavoir";

const ONGLETS = [
  { code: "parcours", nom: "Parcours", Icone: Route },
  { code: "demarches", nom: "Démarches", Icone: MapPinned },
  { code: "offres", nom: "Offres d'emploi", Icone: Briefcase },
  // Emploi → « En attendant » : opportunités du pays de départ, nos formations en premier (session opportunités, 16/11).
  { code: "opportunites", nom: "Opportunités", Icone: GraduationCap },
  { code: "conseils", nom: "Conseils des livres", Icone: BookOpen },
] as const;

type Onglet = (typeof ONGLETS)[number]["code"];

export function Contenu() {
  const [onglet, setOnglet] = useState<Onglet>("parcours");
  const { donnees: contenu, erreur, enCours, recharger } = useChargement(lireContenu, "contenu");

  // /admin/contenu#offres ouvre directement l'onglet demandé.
  useEffect(() => {
    const lire = () => {
      const demande = window.location.hash.replace("#", "");
      if (ONGLETS.some((o) => o.code === demande)) setOnglet(demande as Onglet);
    };
    lire();
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, []);

  function choisir(code: Onglet) {
    setOnglet(code);
    try {
      window.history.replaceState(null, "", `#${code}`);
    } catch {
      // L'adresse reste telle quelle.
    }
  }

  const attendLeContenu = onglet === "parcours" || onglet === "demarches";

  return (
    <div className="flex flex-col gap-4">
      <TitrePage sur="Administration" titre="Contenu" />
      <div className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        <div className="flex w-max gap-2" role="group" aria-label="Parties du contenu">
          {ONGLETS.map(({ code, nom, Icone }) => (
            <Puce key={code} active={onglet === code} onClick={() => choisir(code)} className="whitespace-nowrap">
              <Icone aria-hidden size={16} /> {nom}
            </Puce>
          ))}
        </div>
      </div>

      {attendLeContenu && !contenu && enCours ? <Attente lignes={4} /> : null}
      {attendLeContenu && !contenu && !enCours ? <Refus message={erreur ?? "Le contenu n'a pas pu être lu."} reessayer={recharger} /> : null}

      {onglet === "parcours" && contenu ? <ListeParcours contenu={contenu} /> : null}
      {onglet === "demarches" && contenu ? <ListeDemarches contenu={contenu} /> : null}
      {onglet === "offres" ? <ListeOffres contenu={contenu} /> : null}
      {onglet === "opportunites" ? <ListeOpportunites /> : null}
      {onglet === "conseils" ? <ListeSavoir contenu={contenu} /> : null}
    </div>
  );
}

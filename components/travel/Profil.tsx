"use client";

// Profil : le profil candidat (photo, métier, compétences…), le compte, le projet en cours (modifiable), le thème, la déconnexion.

import { useEffect, useState } from "react";
import { emailAffiche } from "@/lib/travel/entree";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Moon, Pencil, ShieldCheck, Sun } from "lucide-react";
import { useAdmin } from "@/lib/travel/useAdmin";
import { Bouton, Carte, Puce, TitreCarte } from "@/components/ui/base";
import { Feuille } from "@/components/ui/Feuille";
import { numeroLisible } from "@/lib/travel/contact";
import { ecrire } from "@/lib/travel/devises";
import { phraseSituation } from "@/lib/travel/paiement";
import { destination as trouverDestination, nomProjet, paysDepart } from "@/lib/travel/pays";
import { CarteCommunaute } from "./Communaute";
import { FormulaireContact } from "./FicheContact";
import { CarteProfilCandidat } from "./ProfilCandidat";
import { useSession } from "./Session";

function Ligne({ nom, valeur }: { nom: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
      <dt className="shrink-0 text-petit text-ink-muted">{nom}</dt>
      <dd className="min-w-0 truncate text-right text-[15px] text-ink">{valeur || "Non renseigné"}</dd>
    </div>
  );
}

export function Profil() {
  const s = useSession();
  const admin = useAdmin();
  const r = s.reponses;
  const routeur = useRouter();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [sortie, setSortie] = useState(false);
  const [coordonnees, setCoordonnees] = useState(false);
  const [situation, setSituation] = useState("");

  // La phrase dépend de la date du jour : elle est écrite après l'affichage, dans le navigateur.
  useEffect(() => {
    setSituation(phraseSituation(s.abonnement ?? { acces: "EXPIRE", complet: false, niveau: 0, essaiFin: s.essaiFin, expireLe: null, completLe: null }, [], new Date()).texte);
  }, [s.abonnement, s.essaiFin]);

  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  }, []);

  function choisirTheme(t: "dark" | "light") {
    setTheme(t);
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("tv-theme", t);
    } catch {
      // Le choix vaudra pour cette visite.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-petit text-ink-muted">Profil</p>
        <h1 className="titre-lueur text-[24px]">Mon profil</h1>
      </div>

      <CarteProfilCandidat />

      <CarteCommunaute />

      <Carte>
        <TitreCarte>Compte SMART</TitreCarte>
        <p className="truncate text-[15px] font-semibold text-ink">{emailAffiche(s.email) || s.telephone || s.telephoneCompte || s.nom}</p>
        <p className="mt-1 text-petit text-ink-muted">Le même compte ouvre Smart Book et les autres Smart.</p>
      </Carte>

      {admin ? (
        <Carte>
          <TitreCarte>Administration</TitreCarte>
          <p className="text-petit text-ink-muted">Comptes, paiements, guides, contenus et chiffres de Smart TRAVEL.</p>
          <Link href="/admin" className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-champ bg-green-600 px-4 text-[15px] font-semibold text-on-green">
            <ShieldCheck aria-hidden size={18} /> Tableau de bord
          </Link>
        </Carte>
      ) : null}

      <Carte>
        <TitreCarte
          droite={
            <button type="button" onClick={() => setCoordonnees(true)} className="inline-flex min-h-[48px] items-center gap-1 px-1 text-petit font-medium text-green-700 underline">
              <Pencil aria-hidden size={14} /> Modifier
            </button>
          }
        >
          Mes coordonnées
        </TitreCarte>
        <dl>
          <Ligne nom="Nom" valeur={s.nom} />
          <Ligne nom="WhatsApp" valeur={numeroLisible(s.telephone)} />
        </dl>
        <p className="mt-2 text-mention text-ink-muted">Notre équipe utilise ce numéro pour vous accompagner. Il n&apos;est ni vendu ni publié.</p>
      </Carte>
      <Feuille ouverte={coordonnees} surFermeture={() => setCoordonnees(false)} titre="Mes coordonnées" description="Votre nom et votre numéro WhatsApp, avec l'indicatif du pays.">
        <FormulaireContact titreBouton="Enregistrer" surFini={() => setCoordonnees(false)} />
      </Feuille>

      <Carte>
        <TitreCarte>Mon abonnement</TitreCarte>
        {situation ? <p className="text-[15px] text-ink">{situation}</p> : null}
        <Link href="/abonnement" className="bouton-or mt-3 inline-flex min-h-[48px] w-full items-center justify-center rounded-champ px-4 text-[15px] font-semibold">
          Voir les formules
        </Link>
      </Carte>

      <Carte>
        <TitreCarte
          droite={
            <Link href="/projet" className="inline-flex min-h-[48px] items-center gap-1 px-1 text-petit font-medium text-green-700 underline">
              <Pencil aria-hidden size={14} /> Modifier
            </Link>
          }
        >
          Mon projet
        </TitreCarte>
        <dl>
          <Ligne nom="Projet" valeur={nomProjet(r.projet)} />
          <Ligne nom="Départ" valeur={[r.villeDepart, paysDepart(r.paysDepart)?.nom].filter(Boolean).join(", ")} />
          <Ligne nom="Destination" valeur={trouverDestination(r.destination)?.nom ?? ""} />
          <Ligne nom="Passeport" valeur={r.passeport ? (r.passeportExpire ? `Valide jusqu'au ${new Date(`${r.passeportExpire}T00:00:00`).toLocaleDateString("fr-FR")}` : "Oui") : "Pas encore"} />
          <Ligne nom="Capital" valeur={r.capital !== null && r.devise ? ecrire(r.capital, r.devise) : ""} />
        </dl>
        <p className="mt-2 text-mention text-ink-muted">Changer de destination ou de projet ouvre une nouvelle feuille de route. L&apos;avancement de l&apos;ancienne est gardé.</p>
      </Carte>

      <Carte>
        <TitreCarte>Apparence</TitreCarte>
        <div className="flex gap-2">
          <Puce active={theme === "dark"} onClick={() => choisirTheme("dark")}>
            <Moon aria-hidden size={16} /> Nuit
          </Puce>
          <Puce active={theme === "light"} onClick={() => choisirTheme("light")}>
            <Sun aria-hidden size={16} /> Clair
          </Puce>
        </div>
      </Carte>

      <Bouton
        variante="secondaire"
        disabled={sortie}
        onClick={async () => {
          setSortie(true);
          await s.seDeconnecter();
          routeur.replace("/");
        }}
      >
        <LogOut aria-hidden size={18} /> {sortie ? "Un instant" : "Me déconnecter"}
      </Bouton>
    </div>
  );
}

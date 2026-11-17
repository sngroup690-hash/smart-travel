"use client";

// Donner l'accès à qui l'on veut (demande de Frank, 17/11/2026) : l'administrateur tape l'e-mail de la personne,
// choisit la formule et la durée, et l'accès s'ouvre sans paiement. La personne doit déjà être inscrite.
// Tout est vérifié et tracé par la base (tv_admin_acces_donner, table tv_acces_offerts).

import { useState } from "react";
import { Gift } from "lucide-react";
import { Bouton, Carte, TitreCarte } from "@/components/ui/base";
import { dateCourte, messageAdmin } from "@/lib/travel/admin";
import { donnerAcces } from "@/lib/travel/admin-base";
import { Choix, Message } from "./briques";

const DUREES = [
  { valeur: "7", nom: "7 jours" },
  { valeur: "30", nom: "1 mois" },
  { valeur: "90", nom: "3 mois" },
  { valeur: "180", nom: "6 mois" },
  { valeur: "365", nom: "1 an" },
];

export function DonnerAcces({ emailFixe, surDonne }: { /** Fiche d'un client : l'e-mail est déjà connu. */ emailFixe?: string; surDonne?: () => void }) {
  const [email, setEmail] = useState(emailFixe ?? "");
  const [niveau, setNiveau] = useState("2");
  const [jours, setJours] = useState("30");
  const [enCours, setEnCours] = useState(false);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const adresse = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(adresse)) return setAvis({ ton: "refus", texte: "Écrivez l'adresse e-mail de la personne." });
    setEnCours(true);
    setAvis(null);
    try {
      const r = await donnerAcces(adresse, Number(niveau), Number(jours));
      const fin = r.niveau >= 2 ? r.complet_fin : r.fin;
      setAvis({
        ton: "bon",
        texte: `Accès ${r.formule} donné à ${adresse}${fin ? `, jusqu'au ${dateCourte(fin)}` : ""}.${r.profil ? "" : " Cette personne n'a pas encore répondu aux questions de son projet : elle verra son accès dès qu'elle l'aura fait."}`,
      });
      if (!emailFixe) setEmail("");
      surDonne?.();
    } catch (err) {
      setAvis({ ton: "refus", texte: messageAdmin(err) });
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Carte phare>
      <TitreCarte>
        <Gift aria-hidden size={18} className="mr-1.5 inline-block align-[-3px]" />
        Donner un accès
      </TitreCarte>
      <p className="mb-3 text-petit text-ink-muted">Sans paiement, à la personne de votre choix. Les jours s&apos;ajoutent à ce qu&apos;elle a déjà.</p>
      <form onSubmit={envoyer} noValidate className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        {emailFixe ? (
          <p className="min-w-0 break-all text-petit text-ink sm:col-span-2 lg:col-span-1">{emailFixe}</p>
        ) : (
          <label className="flex min-w-0 flex-col gap-1 text-mention text-ink-muted sm:col-span-2 lg:col-span-1">
            E-mail de la personne (déjà inscrite)
            <input type="email" inputMode="email" autoCapitalize="none" spellCheck={false} className="champ" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="personne@exemple.com" />
          </label>
        )}
        <Choix
          nom="Formule"
          valeur={niveau}
          changer={setNiveau}
          options={[
            { valeur: "2", nom: "Complet (tout)" },
            { valeur: "1", nom: "Essentiel" },
          ]}
        />
        <Choix nom="Durée" valeur={jours} changer={setJours} options={DUREES} />
        <Bouton type="submit" disabled={enCours} className="min-h-[44px] sm:col-span-2 lg:col-span-1">
          {enCours ? "Un instant" : "Donner l'accès"}
        </Bouton>
      </form>
      {avis ? (
        <div className="mt-3">
          <Message ton={avis.ton}>{avis.texte}</Message>
        </div>
      ) : null}
    </Carte>
  );
}

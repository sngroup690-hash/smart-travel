"use client";

// La page « Inviter » : le lien de la personne, le partage sur WhatsApp, et où elle en est (12 sur 50).

import { useEffect, useState } from "react";
import { Check, Copy, Gift, MessageCircle, Share2 } from "lucide-react";
import { Bouton, Carte, Progression, TitreCarte } from "@/components/ui/base";
import { avancement, lienInvitation, lienWhatsApp, lireParrainage, texteDePartage, type Parrainage as Etat } from "@/lib/travel/parrainage";
import { useSession } from "../Session";

function dateEnClair(instant: string | null): string {
  if (!instant) return "";
  const [a, m, j] = instant.slice(0, 10).split("-");
  return a && m && j ? `${j}/${m}/${a}` : "";
}

export function Parrainage() {
  const s = useSession();
  const [p, setP] = useState<Etat | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "erreur">("en-cours");
  const [tour, setTour] = useState(0);
  const [origine, setOrigine] = useState("https://travel.smartbookcm.com");
  const [copie, setCopie] = useState(false);
  const [partage, setPartage] = useState(false);

  useEffect(() => {
    setOrigine(window.location.origin);
    setPartage(typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!s.userId || !s.profilEnLigne) return;
    let vivant = true;
    setEtat("en-cours");
    lireParrainage()
      .then((x) => {
        if (!vivant) return;
        setP(x);
        setEtat(x ? "" : "erreur");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [s.userId, s.profilEnLigne, tour]);

  const lien = p ? lienInvitation(origine, p.code) : "";
  const message = lien ? texteDePartage(lien) : "";

  async function copier() {
    try {
      await navigator.clipboard.writeText(lien);
      setCopie(true);
      window.setTimeout(() => setCopie(false), 2500);
    } catch {
      setCopie(false);
    }
  }

  async function partager() {
    try {
      await navigator.share({ title: "Smart TRAVEL", text: message });
    } catch {
      // Partage annulé : rien à faire.
    }
  }

  const a = p ? avancement(p) : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="flex items-center gap-2 text-petit text-ink-muted">
          <Gift aria-hidden size={16} /> Inviter
        </p>
        <h1 className="titre-lueur text-[24px]">Invitez, et la formule Complet vous est offerte</h1>
        <p className="mt-1 text-petit leading-relaxed text-ink-muted">
          Partagez votre lien. Quand {p?.seuil ?? 50} personnes se sont inscrites grâce à lui, vous recevez automatiquement {p?.jours ?? 30} jours de formule Complet : les guides des dix destinations, le groupe WhatsApp d&apos;entraide, l&apos;emploi, le CV et les langues.
        </p>
      </div>

      {!p ? (
        <Carte>
          <p className="text-petit text-ink">{etat === "erreur" ? "Pas de connexion. Votre lien s'affichera dès le retour du réseau." : "Préparation de votre lien…"}</p>
          {etat === "erreur" ? (
            <Bouton variante="secondaire" className="mt-3" onClick={() => setTour((t) => t + 1)}>
              Réessayer
            </Bouton>
          ) : null}
        </Carte>
      ) : (
        <>
          <Carte phare className="flex flex-col gap-3">
            <TitreCarte droite={<span className="montant text-petit font-semibold text-ink">{a?.faits} sur {a?.seuil}</span>}>Vos inscrits</TitreCarte>
            <Progression valeur={a ? a.faits / a.seuil : 0} couleur="vert" libelle={`${a?.faits} inscrits sur ${a?.seuil}`} />
            <p className="text-petit text-ink-muted">
              {a && a.reste > 0 ? (
                <>
                  Encore <strong className="montant text-ink">{a.reste}</strong> {a.reste > 1 ? "inscriptions" : "inscription"} pour recevoir {p.jours} jours de formule Complet.
                </>
              ) : (
                "Bravo !"
              )}
              {p.valides > 0 ? ` En tout : ${p.valides} ${p.valides > 1 ? "personnes inscrites" : "personne inscrite"} grâce à vous.` : ""}
            </p>
            {p.completPaye && p.completFin ? <p className="text-mention font-semibold text-green-700">Votre formule Complet court jusqu&apos;au {dateEnClair(p.completFin)}.</p> : null}
          </Carte>

          <Carte className="flex flex-col gap-3">
            <TitreCarte>Votre lien</TitreCarte>
            <p className="break-all rounded-champ border border-line bg-white p-3 text-petit font-medium text-ink">{lien}</p>
            <a href={lienWhatsApp(message)} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
              <MessageCircle aria-hidden size={18} /> Partager sur WhatsApp
            </a>
            <div className="grid grid-cols-2 gap-2">
              <Bouton variante="secondaire" onClick={copier}>
                {copie ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />} {copie ? "Copié" : "Copier"}
              </Bouton>
              {partage ? (
                <Bouton variante="secondaire" onClick={partager}>
                  <Share2 aria-hidden size={18} /> Partager
                </Bouton>
              ) : null}
            </div>
          </Carte>

          <Carte>
            <TitreCarte>Ce qui compte</TitreCarte>
            <ul className="flex flex-col gap-2 text-petit leading-relaxed text-ink">
              <li>Une personne qui crée son compte avec votre lien, avec son propre numéro WhatsApp.</li>
              <li>Chaque numéro ne compte qu&apos;une fois, et le vôtre ne compte pas.</li>
              <li>Un compte déjà créé depuis plus de 7 jours ne compte pas.</li>
              <li>
                À chaque tranche de {p.seuil} inscrits, {p.jours} jours de formule Complet sont ajoutés à votre compte, sans rien payer ni rien demander. S&apos;il vous reste des jours d&apos;essai, ils commencent après.
              </li>
            </ul>
          </Carte>

          {p.recompenses.length ? (
            <Carte>
              <TitreCarte>Vos récompenses</TitreCarte>
              <ul className="flex flex-col gap-2">
                {p.recompenses.map((r) => (
                  <li key={r.palier} className="flex items-center gap-2 text-petit text-ink">
                    <Gift aria-hidden size={16} className="text-green-700" /> {r.jours} jours de formule Complet, le {dateEnClair(r.le)} ({r.palier * p.seuil} inscrits)
                  </li>
                ))}
              </ul>
            </Carte>
          ) : null}
        </>
      )}
    </div>
  );
}

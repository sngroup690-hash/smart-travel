"use client";

// Réserver un trajet chez une compagnie partenaire : la réservation est notée chez Smart TRAVEL (référence TR-…),
// puis le voyageur appelle ou écrit à la compagnie avec sa référence pour avoir la réduction.

import { useState } from "react";
import { BadgePercent, MessageCircle, Phone } from "lucide-react";
import { Bouton } from "@/components/ui/base";
import { fcfa, reserver } from "@/lib/travel/transporteurs";
import { lienAppel, lienWhatsApp, premierNumero } from "@/lib/travel/voyage";

export function Reserver({ operateurId, ligneId, de, vers, reduction }: { operateurId: string; ligneId?: string; de: string; vers: string; reduction: number }) {
  const [ouvert, setOuvert] = useState(false);
  const [f, setF] = useState({ nom: "", telephone: "", date_voyage: "", passagers: "1" });
  const [res, setRes] = useState<Awaited<ReturnType<typeof reserver>> | null>(null);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  if (res) {
    const message = `Bonjour, je réserve par Smart TRAVEL : ${de} → ${vers}${f.date_voyage ? ` le ${new Date(f.date_voyage).toLocaleDateString("fr-FR")}` : ""}, ${f.passagers} passager(s), au nom de ${f.nom}. Référence ${res.reference} (réduction Smart TRAVEL ${fcfa(res.reduction_fcfa)}).`;
    const wa = premierNumero(res.whatsapp ?? res.telephone);
    const tel = premierNumero(res.telephone);
    return (
      <div className="carte-phare flex flex-col gap-2 rounded-carte p-3">
        <p className="text-petit font-semibold text-ink">
          Réservation notée : <span className="text-[#FFD400]">{res.reference}</span>
        </p>
        <p className="text-mention text-ink-muted">Contactez maintenant {res.nom} en donnant cette référence pour confirmer votre place et avoir la réduction de {fcfa(res.reduction_fcfa)}.</p>
        <div className="flex flex-wrap gap-2">
          {wa && lienWhatsApp(wa, message) ? (
            <a href={lienWhatsApp(wa, message)!} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[44px] items-center gap-2 rounded-champ px-3 text-petit font-semibold">
              <MessageCircle size={16} aria-hidden /> Envoyer sur WhatsApp
            </a>
          ) : null}
          {tel ? (
            <a href={lienAppel(tel)} className="inline-flex min-h-[44px] items-center gap-2 rounded-champ border border-line px-3 text-petit font-semibold text-ink">
              <Phone size={16} aria-hidden /> Appeler {tel}
            </a>
          ) : null}
        </div>
      </div>
    );
  }

  if (!ouvert)
    return (
      <Bouton variante="or" onClick={() => setOuvert(true)} className="self-start">
        <BadgePercent size={16} aria-hidden /> Réserver avec {reduction > 0 ? `${fcfa(reduction)} de réduction` : "Smart TRAVEL"}
      </Bouton>
    );

  return (
    <form
      className="grid grid-cols-1 gap-2 rounded-carte border border-line p-3 min-[420px]:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setErreur("");
        setEnvoi(true);
        try {
          setRes(await reserver({ operateur_id: operateurId, ligne_id: ligneId ?? null, de, vers, ...f, passagers: Number(f.passagers) }));
        } catch (err) {
          setErreur(err instanceof Error ? err.message : "Réservation impossible");
        } finally {
          setEnvoi(false);
        }
      }}
    >
      <input required className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder="Votre nom" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
      <input required inputMode="tel" className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder="Votre téléphone" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} />
      <label className="flex flex-col gap-1 text-mention text-ink-muted">
        Date du voyage
        <input type="date" className="champ min-h-[44px] rounded-champ px-3 text-[16px]" value={f.date_voyage} onChange={(e) => setF({ ...f, date_voyage: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-mention text-ink-muted">
        Passagers
        <input type="number" min={1} max={20} className="champ min-h-[44px] rounded-champ px-3 text-[16px]" value={f.passagers} onChange={(e) => setF({ ...f, passagers: e.target.value })} />
      </label>
      {erreur ? <p className="text-petit text-danger min-[420px]:col-span-2">{erreur}</p> : null}
      <Bouton type="submit" variante="or" disabled={envoi} className="min-[420px]:col-span-2">
        {envoi ? "Envoi…" : "Réserver"}
      </Bouton>
    </form>
  );
}

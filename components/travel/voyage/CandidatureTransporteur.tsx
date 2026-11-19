"use client";

// Formulaire « Je veux devenir partenaire » des compagnies de transport (page /transporteurs).

import { useState } from "react";
import { Bouton } from "@/components/ui/base";
import { DEPARTS_VOYAGE, nomPays } from "@/lib/travel/continents";
import { candidater } from "@/lib/travel/transporteurs";
import { MODES } from "@/lib/travel/voyage";

export function CandidatureTransporteur() {
  const [f, setF] = useState({ nom: "", pays: "CM", mode: "bus", contact: "", telephone: "", whatsapp: "", message: "" });
  const [etat, setEtat] = useState<"" | "envoi" | "ok">("");
  const [erreur, setErreur] = useState("");
  const champ = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value }) });

  if (etat === "ok")
    return <p className="carte-phare rounded-carte p-4 text-[15px] text-ink">Merci. Frank Simo vous écrit sur WhatsApp très vite avec le lien de votre espace.</p>;

  return (
    <form
      className="carte grid grid-cols-1 gap-3 rounded-carte p-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setErreur("");
        setEtat("envoi");
        try {
          await candidater(f);
          setEtat("ok");
        } catch (err) {
          setErreur(err instanceof Error ? err.message : "Envoi impossible. Réessayez.");
          setEtat("");
        }
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-petit font-semibold text-ink">Nom de la compagnie</span>
        <input required className="champ min-h-[48px] rounded-champ px-3 text-[16px]" {...champ("nom")} placeholder="Ex. Buca Voyages" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-petit font-semibold text-ink">Pays</span>
        <select className="champ min-h-[48px] rounded-champ px-3 text-[16px]" {...champ("pays")}>
          {DEPARTS_VOYAGE.map((p) => ({ code: p.code, nom: nomPays(p.code) }))
            .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
            .map((p) => (
              <option key={p.code} value={p.code}>
                {p.nom}
              </option>
            ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-petit font-semibold text-ink">Type de transport</span>
        <select className="champ min-h-[48px] rounded-champ px-3 text-[16px]" {...champ("mode")}>
          {MODES.map((m) => (
            <option key={m.code} value={m.code}>
              {m.nom}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-petit font-semibold text-ink">Votre nom</span>
        <input className="champ min-h-[48px] rounded-champ px-3 text-[16px]" {...champ("contact")} placeholder="Responsable" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-petit font-semibold text-ink">Téléphone de réservation</span>
        <input required inputMode="tel" className="champ min-h-[48px] rounded-champ px-3 text-[16px]" {...champ("telephone")} placeholder="+237 6…" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-petit font-semibold text-ink">WhatsApp (si différent)</span>
        <input inputMode="tel" className="champ min-h-[48px] rounded-champ px-3 text-[16px]" {...champ("whatsapp")} placeholder="+237 6…" />
      </label>
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="text-petit font-semibold text-ink">Vos trajets (facultatif)</span>
        <textarea rows={3} className="champ rounded-champ px-3 py-2 text-[16px]" {...champ("message")} placeholder="Ex. Douala → Yaoundé, Douala → Bafoussam" />
      </label>
      {erreur ? <p className="text-petit text-danger sm:col-span-2">{erreur}</p> : null}
      <Bouton type="submit" variante="or" disabled={etat === "envoi"} className="sm:col-span-2">
        {etat === "envoi" ? "Envoi…" : "Je veux devenir partenaire"}
      </Bouton>
    </form>
  );
}

"use client";

// Espace d'une compagnie de transport (lien personnel /transporteur/<jeton>) : devenir partenaire (numéros, réduction),
// mettre à jour ses trajets (tarifs, horaires, durée), ajouter un trajet, suivre ses réservations et la commission.

import { useCallback, useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { Drapeau } from "@/components/travel/Drapeau";
import { nomPays } from "@/lib/travel/continents";
import { changerReservation, enregistrerInfos, enregistrerLigne, fcfa, lireEspace, type EspaceTransporteur } from "@/lib/travel/transporteurs";

type Ligne = EspaceTransporteur["lignes"][number];
const STATUTS_RES: Record<string, string> = { nouvelle: "Nouvelle", confirmee: "Confirmée", voyage_fait: "Voyage fait", annulee: "Annulée" };

function FormLigne({ jeton, l, devise, fini }: { jeton: string; l: Ligne | null; devise: string; fini: () => void }) {
  const [f, setF] = useState({
    de: l?.de ?? "",
    vers: l?.vers ?? "",
    tarif_min: l?.tarif_min?.toString() ?? "",
    tarif_max: l?.tarif_max && l.tarif_max !== l.tarif_min ? l.tarif_max.toString() : "",
    horaires: l?.horaires ?? "",
    duree: l?.duree ?? "",
    tarif_texte: l?.tarif_texte ?? "",
  });
  const [msg, setMsg] = useState("");
  const champ = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }) });
  return (
    <form
      className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg("");
        try {
          await enregistrerLigne(jeton, l?.id ?? null, { ...f, devise });
          setMsg("Enregistré. Le site est à jour dans moins d'une heure.");
          fini();
        } catch (err) {
          setMsg(err instanceof Error ? err.message : "Enregistrement impossible");
        }
      }}
    >
      {!l ? (
        <>
          <input required className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder="Ville de départ" {...champ("de")} />
          <input required className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder="Ville d'arrivée" {...champ("vers")} />
        </>
      ) : null}
      <input inputMode="numeric" className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder={`Prix le plus bas (${devise === "XAF" || devise === "XOF" ? "F CFA" : devise})`} {...champ("tarif_min")} />
      <input inputMode="numeric" className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder="Prix le plus haut (VIP), facultatif" {...champ("tarif_max")} />
      <input className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder="Horaires (ex. départs 6 h, 9 h, 14 h)" {...champ("horaires")} />
      <input className="champ min-h-[44px] rounded-champ px-3 text-[16px]" placeholder="Durée (ex. 4 h)" {...champ("duree")} />
      <input className="champ min-h-[44px] rounded-champ px-3 text-[16px] min-[480px]:col-span-2" placeholder="Détail des prix (ex. Classique 4 000 F, VIP 6 000 F)" {...champ("tarif_texte")} />
      <Bouton type="submit" className="min-[480px]:col-span-2">
        <Check size={16} aria-hidden /> {l ? "Enregistrer ce trajet" : "Ajouter ce trajet"}
      </Bouton>
      {msg ? <p className="text-petit text-ink-muted min-[480px]:col-span-2">{msg}</p> : null}
    </form>
  );
}

export function EspaceTransporteurPage({ jeton }: { jeton: string }) {
  const [e, setE] = useState<EspaceTransporteur | null>(null);
  const [erreur, setErreur] = useState("");
  const [ajout, setAjout] = useState(false);
  const [infos, setInfos] = useState({ telephone: "", whatsapp: "", site: "", reduction_fcfa: "500", accepte: false });
  const [msgInfos, setMsgInfos] = useState("");

  const charger = useCallback(async () => {
    try {
      const d = await lireEspace(jeton);
      setE(d);
      setInfos((i) => ({ ...i, telephone: d.operateur.telephone ?? "", whatsapp: d.operateur.whatsapp ?? "", site: d.operateur.site ?? "", reduction_fcfa: String(d.operateur.partenaire ? d.operateur.reduction_fcfa : 500), accepte: d.operateur.partenaire }));
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Lien non valable");
    }
  }, [jeton]);
  useEffect(() => {
    void charger();
  }, [charger]);

  if (erreur) return <p className="carte rounded-carte p-4 text-ink">{erreur}</p>;
  if (!e) return <p className="text-ink-muted">Chargement…</p>;
  const o = e.operateur;
  const devise = e.lignes.find((l) => l.devise)?.devise ?? (["CM", "GA", "CG", "TD", "CF", "GQ"].includes(o.pays) ? "XAF" : "XOF");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <Drapeau code={o.pays} taille={28} />
        <div>
          <h1 className="font-titre text-[26px] font-bold text-ink">{o.nom}</h1>
          <p className="text-petit text-ink-muted">
            Votre espace Smart TRAVEL · {nomPays(o.pays)} {o.partenaire ? "· Partenaire" : ""}
          </p>
        </div>
      </div>

      <Carte phare>
        <h2 className="mb-2 text-[17px] font-semibold text-ink">{o.partenaire ? "Vos coordonnées et votre réduction" : "1. Devenir partenaire (gratuit)"}</h2>
        <p className="mb-3 text-petit text-ink-muted">
          Commission Smart TRAVEL : {fcfa(e.conditions.commission_fcfa)} par passager venu par nous, seulement quand le voyage est fait. {e.conditions.versement}
        </p>
        <form
          className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2"
          onSubmit={async (ev) => {
            ev.preventDefault();
            setMsgInfos("");
            try {
              await enregistrerInfos(jeton, { ...infos, reduction_fcfa: Number(infos.reduction_fcfa || 0) });
              setMsgInfos("Enregistré. Votre compagnie porte maintenant le badge « Partenaire » et les voyageurs peuvent réserver avec votre réduction.");
              void charger();
            } catch (err) {
              setMsgInfos(err instanceof Error ? err.message : "Enregistrement impossible");
            }
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-petit font-semibold text-ink">Téléphone de réservation</span>
            <input className="champ min-h-[44px] rounded-champ px-3 text-[16px]" value={infos.telephone} onChange={(ev) => setInfos({ ...infos, telephone: ev.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-petit font-semibold text-ink">WhatsApp</span>
            <input className="champ min-h-[44px] rounded-champ px-3 text-[16px]" value={infos.whatsapp} onChange={(ev) => setInfos({ ...infos, whatsapp: ev.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-petit font-semibold text-ink">Site ou page Facebook (facultatif)</span>
            <input className="champ min-h-[44px] rounded-champ px-3 text-[16px]" value={infos.site} onChange={(ev) => setInfos({ ...infos, site: ev.target.value })} placeholder="https://" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-petit font-semibold text-ink">Réduction pour nos voyageurs (F par passager)</span>
            <input inputMode="numeric" className="champ min-h-[44px] rounded-champ px-3 text-[16px]" value={infos.reduction_fcfa} onChange={(ev) => setInfos({ ...infos, reduction_fcfa: ev.target.value.replace(/\D/g, "") })} />
          </label>
          <label className="flex items-start gap-2 text-petit text-ink min-[480px]:col-span-2">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={infos.accepte} onChange={(ev) => setInfos({ ...infos, accepte: ev.target.checked })} />
            J&apos;accepte : chaque voyageur venu par Smart TRAVEL reçoit la réduction ci-dessus, et je verse {fcfa(e.conditions.commission_fcfa)} par passager dont le voyage est fait.
          </label>
          <Bouton type="submit" variante="or" className="min-[480px]:col-span-2">
            {o.partenaire ? "Enregistrer" : "Devenir partenaire"}
          </Bouton>
          {msgInfos ? <p className="text-petit text-ink-muted min-[480px]:col-span-2">{msgInfos}</p> : null}
        </form>
      </Carte>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[18px] font-semibold text-ink">{o.partenaire ? "Vos trajets et vos tarifs" : "2. Vos trajets et vos tarifs"}</h2>
          <Bouton variante="secondaire" onClick={() => setAjout(!ajout)}>
            <Plus size={16} aria-hidden /> Ajouter un trajet
          </Bouton>
        </div>
        {ajout ? (
          <Carte>
            <FormLigne jeton={jeton} l={null} devise={devise} fini={() => { setAjout(false); void charger(); }} />
          </Carte>
        ) : null}
        {e.lignes.map((l) => (
          <Carte key={l.id} className="flex flex-col gap-2">
            <p className="font-semibold text-ink">
              {l.de} → {l.vers}
            </p>
            <p className="text-mention text-ink-muted">{l.tarif_min !== null ? `Prix affiché : ${fcfa(l.tarif_min)}${l.tarif_max && l.tarif_max !== l.tarif_min ? ` à ${fcfa(l.tarif_max)}` : ""} (mis à jour en ${l.tarif_date ?? "?"})` : "Aucun prix affiché pour l'instant"}</p>
            <FormLigne jeton={jeton} l={l} devise={devise} fini={() => void charger()} />
          </Carte>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[18px] font-semibold text-ink">Vos réservations Smart TRAVEL</h2>
        <p className="text-petit text-ink-muted">
          {e.totaux.reservations} réservation(s), {e.totaux.voyages_faits} voyage(s) fait(s). Commission à verser : <strong className="text-ink">{fcfa(e.totaux.commission_due)}</strong>. Déjà versée : {fcfa(e.totaux.commission_payee)}.
        </p>
        {e.reservations.length ? (
          <ul className="flex flex-col gap-2">
            {e.reservations.map((r) => (
              <li key={r.id}>
                <Carte className="flex flex-col gap-2">
                  <p className="font-semibold text-ink">
                    {r.reference} · {r.de} → {r.vers}
                  </p>
                  <p className="text-petit text-ink-muted">
                    {r.nom}, {r.telephone} · {r.passagers} passager(s){r.date_voyage ? ` · le ${new Date(r.date_voyage).toLocaleDateString("fr-FR")}` : ""} · réduction {fcfa(r.reduction_fcfa)} · commission {fcfa(r.commission_fcfa)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(["confirmee", "voyage_fait", "annulee"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={!!r.commission_payee_le}
                        onClick={async () => {
                          await changerReservation(jeton, r.id, s);
                          void charger();
                        }}
                        className={cx("inline-flex min-h-[40px] items-center rounded-full border px-3 text-mention font-semibold", r.statut === s ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted")}
                      >
                        {STATUTS_RES[s]}
                      </button>
                    ))}
                  </div>
                </Carte>
              </li>
            ))}
          </ul>
        ) : (
          <p className="carte rounded-carte p-4 text-petit text-ink-muted">Pas encore de réservation. Elles arrivent ici dès qu&apos;un voyageur réserve chez vous par Smart TRAVEL.</p>
        )}
      </section>
    </div>
  );
}

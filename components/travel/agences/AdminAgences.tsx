"use client";

// Administration des agences partenaires : valider ou refuser les inscriptions, régler la commission (générale et
// agence par agence), confier une demande sans agence, noter les commissions réglées.

import { useId, useMemo, useState } from "react";
import { Building2, ExternalLink, Loader2, MapPin, MessageCircle, Plane, Ticket, Wallet } from "lucide-react";
import { Bouton, Carte, Puce } from "@/components/ui/base";
import { Attente, Chiffre, Etiquette, Message, Refus, TitrePage, useChargement } from "@/components/travel/admin/briques";
import {
  STATUTS_AGENCE,
  STATUTS_DEMANDE,
  dateLongue,
  ecrireTaux,
  fcfa,
  lienCarte,
  lienWhatsApp,
  messageInvitation,
  messageAgences,
  nomDestinationDemande,
  nomPays,
  pourcent,
  type DemandeBillet,
  type FicheAgence,
  type StatutAgence,
} from "@/lib/travel/agences";
import type { Reglage, VueAdminAgences } from "@/lib/travel/agences-base";
import { CHAMP } from "./Champs";

const base = () => import("@/lib/travel/agences-base");

type FiltreAgences = "en_attente" | "validee" | "annuaire" | "autres";
type FiltreDemandes = "sans_agence" | "a_regler" | "toutes";

const TON_AGENCE: Record<StatutAgence, "vert" | "jaune" | "neutre" | "rouge"> = { en_attente: "jaune", validee: "vert", refusee: "rouge", suspendue: "neutre", repertoriee: "neutre" };

export function AdminAgences() {
  const { donnees, erreur, enCours, recharger } = useChargement<VueAdminAgences>(() => base().then((b) => b.lireAdminAgences()), "agences");
  const [filtreA, setFiltreA] = useState<FiltreAgences>("en_attente");
  const [filtreD, setFiltreD] = useState<FiltreDemandes>("toutes");
  // Les messages restent visibles même quand la carte quitte le filtre (agence validée, demande confiée).
  const [annonceA, setAnnonceA] = useState<string | null>(null);
  const [annonceD, setAnnonceD] = useState<string | null>(null);

  const agences = useMemo(
    () =>
      (donnees?.agences ?? []).filter((a) =>
        filtreA === "autres" ? a.statut === "refusee" || a.statut === "suspendue" : filtreA === "annuaire" ? a.statut === "repertoriee" : a.statut === filtreA,
      ),
    [donnees, filtreA],
  );
  const demandes = useMemo(
    () =>
      (donnees?.demandes ?? []).filter((d) =>
        filtreD === "sans_agence" ? !d.agenceId && d.statut !== "annulee" : filtreD === "a_regler" ? d.statut === "billet_emis" && !d.commissionPayeeLe : true,
      ),
    [donnees, filtreD],
  );
  const validees = (donnees?.agences ?? []).filter((a) => a.statut === "validee");
  const compte = (s: StatutAgence) => (donnees?.agences ?? []).filter((a) => a.statut === s).length;
  const lireNombre = (cle: string) => Number(donnees?.reglages.find((g) => g.cle === cle)?.valeur ?? 0) || 0;
  const commission = { commissionPourcent: lireNombre("agences_commission_pourcent"), commissionFixe: lireNombre("agences_commission_fixe_fcfa") };

  return (
    <div className="flex flex-col gap-6">
      <TitrePage sur="Billets d'avion" titre="Agences partenaires" />
      {erreur && !donnees ? <Refus message={erreur} reessayer={recharger} /> : null}
      {!donnees && enCours ? <Attente lignes={4} /> : null}
      {donnees ? (
        <>
          <section aria-label="Chiffres" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Chiffre titre="Agences validées" valeur={String(validees.length)} detail={[compte("en_attente") ? `${compte("en_attente")} à vérifier` : "", compte("repertoriee") ? `${compte("repertoriee")} dans l'annuaire` : ""].filter(Boolean).join(" · ") || undefined} Icone={Building2} />
            <Chiffre titre="Demandes de billet" valeur={String(donnees.totaux.demandes)} detail={donnees.totaux.sansAgence ? `${donnees.totaux.sansAgence} sans agence` : undefined} Icone={Plane} />
            <Chiffre titre="Billets émis" valeur={String(donnees.totaux.billets)} detail={`${fcfa(donnees.totaux.ventes)} de ventes`} Icone={Ticket} />
            <Chiffre titre="Commission à encaisser" valeur={fcfa(donnees.totaux.commissionDue)} detail={`${fcfa(donnees.totaux.commissionPayee)} déjà encaissés`} Icone={Wallet} />
          </section>

          <ReglagesCommission reglages={donnees.reglages} apres={recharger} />

          <section aria-labelledby="titre-agences" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="titre-agences" className="text-[18px] font-semibold text-ink">
                Agences
              </h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer les agences">
                <Puce active={filtreA === "en_attente"} onClick={() => setFiltreA("en_attente")}>
                  À vérifier ({compte("en_attente")})
                </Puce>
                <Puce active={filtreA === "validee"} onClick={() => setFiltreA("validee")}>
                  Validées ({compte("validee")})
                </Puce>
                <Puce active={filtreA === "annuaire"} onClick={() => setFiltreA("annuaire")}>
                  Annuaire, à inviter ({compte("repertoriee")})
                </Puce>
                <Puce active={filtreA === "autres"} onClick={() => setFiltreA("autres")}>
                  Refusées, suspendues ({compte("refusee") + compte("suspendue")})
                </Puce>
              </div>
            </div>
            {annonceA ? <Message ton="bon">{annonceA}</Message> : null}
            {agences.length === 0 ? (
              <Carte className="text-petit text-ink-muted">
                {donnees.agences.length === 0 ? "Aucune agence inscrite pour le moment. Lien d'inscription à partager : travel.smartbookcm.com/agences" : "Aucune agence dans ce filtre."}
              </Carte>
            ) : (
              <ul className="flex flex-col gap-3">
                {agences.map((a) => (
                  <li key={a.id}>
                    {a.statut === "repertoriee" ? <CarteAnnuaire a={a} commission={commission} apres={recharger} annoncer={setAnnonceA} /> : <CarteAgence a={a} apres={recharger} annoncer={setAnnonceA} />}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="titre-demandes-admin" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="titre-demandes-admin" className="text-[18px] font-semibold text-ink">
                Demandes de billet
              </h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer les demandes">
                <Puce active={filtreD === "toutes"} onClick={() => setFiltreD("toutes")}>
                  Toutes
                </Puce>
                <Puce active={filtreD === "sans_agence"} onClick={() => setFiltreD("sans_agence")}>
                  Sans agence ({donnees.totaux.sansAgence})
                </Puce>
                <Puce active={filtreD === "a_regler"} onClick={() => setFiltreD("a_regler")}>
                  Commission à encaisser
                </Puce>
              </div>
            </div>
            {annonceD ? <Message ton="bon">{annonceD}</Message> : null}
            {demandes.length === 0 ? (
              <Carte className="text-petit text-ink-muted">Aucune demande dans ce filtre.</Carte>
            ) : (
              <ul className="flex flex-col gap-3">
                {demandes.map((d) => (
                  <li key={d.id}>
                    <CarteDemandeAdmin d={d} validees={validees} apres={recharger} annoncer={setAnnonceD} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function ReglagesCommission({ reglages, apres }: { reglages: Reglage[]; apres: () => void }) {
  const id = useId();
  const lire = (cle: string) => reglages.find((g) => g.cle === cle)?.valeur;
  const [pourcentage, setPourcentage] = useState(String(lire("agences_commission_pourcent") ?? ""));
  const [fixe, setFixe] = useState(String(lire("agences_commission_fixe_fcfa") ?? ""));
  const [minimum, setMinimum] = useState(String(lire("agences_reduction_minimum_pourcent") ?? "0"));
  const [versement, setVersement] = useState(typeof lire("agences_versement") === "string" ? String(lire("agences_versement")) : "");
  const [enCours, setEnCours] = useState(false);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);

  async function enregistrer() {
    setAvis(null);
    const p = Number(pourcentage.replace(",", "."));
    const f = Number(fixe.replace(/\s/g, ""));
    if (!Number.isFinite(p) || p < 0 || p > 50) return setAvis({ ton: "refus", texte: "Le taux doit être un nombre entre 0 et 50." });
    if (!Number.isInteger(f) || f < 0) return setAvis({ ton: "refus", texte: "Le montant fixe doit être un nombre entier de FCFA." });
    const m = Number(minimum.replace(",", "."));
    if (!Number.isInteger(m) || m < 0 || m > 50) return setAvis({ ton: "refus", texte: "La réduction minimale doit être un nombre entier entre 0 et 50." });
    setEnCours(true);
    try {
      const b = await base();
      await b.modifierReglageAgences("agences_commission_pourcent", p);
      await b.modifierReglageAgences("agences_commission_fixe_fcfa", f);
      await b.modifierReglageAgences("agences_reduction_minimum_pourcent", m);
      await b.modifierReglageAgences("agences_versement", versement.trim());
      setAvis({ ton: "bon", texte: "Enregistré. Le nouveau taux s'applique aux agences qui s'inscrivent à partir de maintenant ; changez-le agence par agence pour les autres." });
      apres();
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAgences(e) });
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Carte className="flex flex-col gap-3">
      <h2 className="text-[16px] font-semibold text-ink">Commission de Smart TRAVEL</h2>
      <p className="text-petit text-ink-muted">
        Smart TRAVEL vend les billets des agences partenaires à ses voyageurs, avec une réduction accordée par l&apos;agence, et reçoit une commission : prix payé × taux +
        montant fixe × passagers, calculée et figée quand l&apos;agence note « billet émis ». L&apos;agence encaisse le billet ; elle verse la commission à Smart TRAVEL.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-p`} className="text-petit font-semibold text-ink">
            Taux pour les nouvelles agences (% du prix du billet)
          </label>
          <input id={`${id}-p`} className={CHAMP} inputMode="decimal" value={pourcentage} onChange={(e) => setPourcentage(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-f`} className="text-petit font-semibold text-ink">
            Montant fixe par passager (FCFA, 0 = aucun)
          </label>
          <input id={`${id}-f`} className={CHAMP} inputMode="numeric" value={fixe} onChange={(e) => setFixe(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor={`${id}-m`} className="text-petit font-semibold text-ink">
            Réduction minimale que l&apos;agence accorde aux voyageurs Smart TRAVEL (%, 0 = elle choisit)
          </label>
          <input id={`${id}-m`} className={CHAMP} inputMode="numeric" value={minimum} onChange={(e) => setMinimum(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor={`${id}-v`} className="text-petit font-semibold text-ink">
            Comment l&apos;agence verse la commission (texte lu dans son espace)
          </label>
          <textarea id={`${id}-v`} className={`${CHAMP} min-h-[80px] py-3`} value={versement} onChange={(e) => setVersement(e.target.value)} maxLength={2000} />
        </div>
      </div>
      {avis ? <Message ton={avis.ton}>{avis.texte}</Message> : null}
      <Bouton onClick={() => void enregistrer()} disabled={enCours} className="w-fit">
        {enCours ? <Loader2 aria-hidden size={16} className="animate-spin" /> : null} Enregistrer
      </Bouton>
    </Carte>
  );
}

function CarteAgence({ a, apres, annoncer }: { a: FicheAgence; apres: () => void; annoncer: (texte: string) => void }) {
  const id = useId();
  const [motif, setMotif] = useState(a.motif);
  const [pourcentage, setPourcentage] = useState(String(a.commissionPourcent));
  const [fixe, setFixe] = useState(String(a.commissionFixe));
  const [reduction, setReduction] = useState(String(a.reduction).replace(".", ","));
  const [enCours, setEnCours] = useState(false);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);
  const numero = a.telephone.replace(/\D/g, "");

  async function agir(action: () => Promise<unknown>, texte: string) {
    setAvis(null);
    setEnCours(true);
    try {
      await action();
      setAvis(null);
      annoncer(texte);
      apres();
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAgences(e) });
    } finally {
      setEnCours(false);
    }
  }

  const statut = (s: StatutAgence, texte: string) => agir(() => base().then((b) => b.changerStatutAgence(a.id, s, motif)), texte);
  const taux = () => {
    const p = Number(pourcentage.replace(",", "."));
    const f = Number(fixe.replace(/\s/g, ""));
    const r = Number(reduction.replace(",", "."));
    if (!Number.isFinite(p) || p < 0 || p > 50 || !Number.isInteger(f) || f < 0 || !Number.isFinite(r) || r < 0 || r > 50)
      return setAvis({ ton: "refus", texte: "Taux et réduction entre 0 et 50, montant fixe en FCFA entiers." });
    return agir(() => base().then((b) => b.changerConditionsAgence(a.id, p, f, r)), "Conditions de l'agence enregistrées (pour ses prochains billets).");
  };

  return (
    <Carte className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[16px] font-semibold text-ink">{a.nom}</h3>
          <p className="text-petit text-ink-muted">
            {[a.quartier, a.ville, nomPays(a.pays)].filter(Boolean).join(", ")} · inscrite le {dateLongue(a.creeLe)}
          </p>
        </div>
        <Etiquette ton={TON_AGENCE[a.statut]}>{STATUTS_AGENCE[a.statut]}</Etiquette>
      </div>
      <dl className="grid gap-x-4 gap-y-1 text-petit sm:grid-cols-2">
        <Ligne nom="Responsable" valeur={a.responsable} />
        <Ligne nom="WhatsApp" valeur={a.telephone} />
        <Ligne nom="E-mail" valeur={a.email} />
        <Ligne nom="RCCM" valeur={a.rccm || "non donné"} />
        <Ligne nom="Licence" valeur={a.licence || "non donnée"} />
        <Ligne nom="IATA" valeur={a.iata ? "oui (selon l'agence)" : "non"} />
        <Ligne nom="Compagnies" valeur={a.compagnies || "non précisé"} />
        <Ligne nom="Destinations" valeur={a.destinations.length ? a.destinations.map(nomDestinationDemande).join(", ") : "toutes"} />
        {a.site ? <Ligne nom="Site" valeur={a.site} /> : null}
        <Ligne nom="Réduction voyageurs" valeur={pourcent(a.reduction)} />
        <Ligne nom="Commission" valeur={ecrireTaux(a.commissionPourcent, a.commissionFixe)} />
        <Ligne nom="Ventes" valeur={`${a.billets ?? 0} billet(s), ${fcfa(a.ventes)} · à encaisser ${fcfa(a.commissionDue)}`} />
      </dl>
      {a.message ? <p className="text-petit text-ink">« {a.message} »</p> : null}

      <div className="flex flex-wrap gap-2">
        {numero.length >= 10 ? (
          <a
            href={lienWhatsApp(numero, `Bonjour ${a.responsable.split(" ")[0] ?? ""}, ici Smart TRAVEL. Nous avons bien reçu l'inscription de ${a.nom} comme agence partenaire.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-champ border border-line px-3 text-petit font-semibold text-ink hover:border-green-600"
          >
            <MessageCircle aria-hidden size={16} /> WhatsApp
          </a>
        ) : null}
        {a.statut !== "validee" ? (
          <Bouton onClick={() => void statut("validee", "Agence validée : elle apparaît maintenant aux voyageurs.")} disabled={enCours} className="min-h-[44px] text-petit">
            Valider
          </Bouton>
        ) : (
          <Bouton variante="secondaire" onClick={() => void statut("suspendue", "Agence suspendue : les voyageurs ne la voient plus.")} disabled={enCours} className="min-h-[44px] text-petit">
            Suspendre
          </Bouton>
        )}
        {a.statut === "en_attente" ? (
          <Bouton variante="secondaire" onClick={() => void statut("refusee", "Inscription refusée.")} disabled={enCours} className="min-h-[44px] text-petit">
            Refuser
          </Bouton>
        ) : null}
      </div>

      <details className="rounded-champ border border-line p-3">
        <summary className="cursor-pointer text-petit font-semibold text-ink">Motif, réduction et commission de cette agence</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <label htmlFor={`${id}-motif`} className="text-petit font-semibold text-ink">
              Motif (lu par l&apos;agence en cas de refus ou de suspension)
            </label>
            <input id={`${id}-motif`} className={CHAMP} value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-p`} className="text-petit font-semibold text-ink">
              Taux (%)
            </label>
            <input id={`${id}-p`} className={CHAMP} inputMode="decimal" value={pourcentage} onChange={(e) => setPourcentage(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-f`} className="text-petit font-semibold text-ink">
              Fixe par passager (FCFA)
            </label>
            <input id={`${id}-f`} className={CHAMP} inputMode="numeric" value={fixe} onChange={(e) => setFixe(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-r`} className="text-petit font-semibold text-ink">
              Réduction voyageurs (%)
            </label>
            <input id={`${id}-r`} className={CHAMP} inputMode="decimal" value={reduction} onChange={(e) => setReduction(e.target.value)} />
          </div>
          <div className="flex items-end sm:col-span-3">
            <Bouton variante="secondaire" onClick={() => void taux()} disabled={enCours} className="min-h-[48px] w-full text-petit sm:w-fit">
              Enregistrer la réduction et la commission
            </Bouton>
          </div>
        </div>
      </details>
      {avis ? <Message ton={avis.ton}>{avis.texte}</Message> : null}
    </Carte>
  );
}

function Ligne({ nom, valeur }: { nom: string; valeur: string }) {
  return (
    <div className="flex min-w-0 gap-2">
      <dt className="shrink-0 text-ink-muted">{nom} :</dt>
      <dd className="min-w-0 break-words text-ink">{valeur}</dd>
    </div>
  );
}

function CarteDemandeAdmin({ d, validees, apres, annoncer }: { d: DemandeBillet; validees: FicheAgence[]; apres: () => void; annoncer: (texte: string) => void }) {
  const id = useId();
  const [choix, setChoix] = useState(d.agenceId ?? "");
  const [note, setNote] = useState(d.commissionNote ?? "");
  const [enCours, setEnCours] = useState(false);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);
  const numero = d.telephone.replace(/\D/g, "");
  const arrivee = [d.villeArrivee, nomDestinationDemande(d.destination)].filter(Boolean).join(", ");

  async function agir(action: () => Promise<unknown>, texte: string) {
    setAvis(null);
    setEnCours(true);
    try {
      await action();
      setAvis(null);
      annoncer(texte);
      apres();
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAgences(e) });
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Carte className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-mention font-semibold text-green-700">
            {d.reference} · {dateLongue(d.creeLe)}
          </p>
          <h3 className="text-[16px] font-semibold text-ink">
            {d.departVille} → {arrivee}
          </h3>
          <p className="text-petit text-ink-muted">
            {d.nom} · {d.telephone} · {d.passagers} passager{d.passagers > 1 ? "s" : ""}
            {d.dateDepart ? ` · départ le ${dateLongue(d.dateDepart)}` : ""} · agence : {d.agenceNom || "aucune"}
          </p>
        </div>
        <Etiquette ton={d.statut === "billet_emis" ? "vert" : d.statut === "annulee" ? "rouge" : "jaune"}>{STATUTS_DEMANDE[d.statut]}</Etiquette>
      </div>

      {d.statut === "billet_emis" ? (
        <p className="text-petit text-ink">
          Billet : <strong>{fcfa(d.prix)}</strong> · commission : <strong>{fcfa(d.commission)}</strong>
          {d.commissionPayeeLe ? <span className="text-green-700"> · encaissée le {dateLongue(d.commissionPayeeLe)}</span> : <span className="text-ink-muted"> · à encaisser</span>}
          {d.noteAgence ? <span className="text-ink-muted"> · note de l&apos;agence : {d.noteAgence}</span> : null}
        </p>
      ) : null}

      <div className="flex flex-wrap items-end gap-2">
        {numero.length >= 10 ? (
          <a
            href={lienWhatsApp(numero, `Bonjour ${d.nom.split(" ")[0] ?? ""}, ici Smart TRAVEL, au sujet de votre demande de billet ${d.reference}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-champ border border-line px-3 text-petit font-semibold text-ink hover:border-green-600"
          >
            <MessageCircle aria-hidden size={16} /> Voyageur
          </a>
        ) : null}
        {d.statut !== "billet_emis" ? (
          <>
            <label htmlFor={`${id}-ag`} className="sr-only">
              Confier à une agence
            </label>
            <select id={`${id}-ag`} className={`${CHAMP} min-h-[44px] w-auto max-w-full`} value={choix} onChange={(e) => setChoix(e.target.value)}>
              <option value="">Aucune agence</option>
              {validees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nom} ({a.ville})
                </option>
              ))}
            </select>
            <Bouton
              variante="secondaire"
              onClick={() => void agir(() => base().then((b) => b.attribuerDemande(d.id, choix || null)), choix ? "Demande confiée à l'agence." : "Demande retirée de l'agence.")}
              disabled={enCours || choix === (d.agenceId ?? "")}
              className="min-h-[44px] text-petit"
            >
              Confier
            </Bouton>
          </>
        ) : (
          <>
            <label htmlFor={`${id}-note`} className="sr-only">
              Note du versement
            </label>
            <input id={`${id}-note`} className={`${CHAMP} min-h-[44px] w-auto`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Référence Mobile Money" maxLength={300} />
            <Bouton
              variante={d.commissionPayeeLe ? "secondaire" : "principal"}
              onClick={() =>
                void agir(
                  () => base().then((b) => b.noterCommissionPayee(d.id, !d.commissionPayeeLe, note)),
                  d.commissionPayeeLe ? "Commission remise « à encaisser »." : "Commission notée comme encaissée.",
                )
              }
              disabled={enCours}
              className="min-h-[44px] text-petit"
            >
              {d.commissionPayeeLe ? "Annuler l'encaissement" : "Commission encaissée"}
            </Bouton>
          </>
        )}
      </div>
      {avis ? <Message ton={avis.ton}>{avis.texte}</Message> : null}
    </Carte>
  );
}

/** Une agence de l'annuaire (trouvée sur une page publique) : l'inviter à devenir partenaire, ou la retirer. */
function CarteAnnuaire({ a, commission, apres, annoncer }: { a: FicheAgence; commission: { commissionPourcent: number; commissionFixe: number }; apres: () => void; annoncer: (texte: string) => void }) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const numero = (a.telephone ?? "").replace(/\D/g, "");

  async function retirer() {
    setErreur("");
    setEnCours(true);
    try {
      await (await base()).changerStatutAgence(a.id, "refusee", "Retirée de l'annuaire");
      annoncer(`${a.nom} est retirée de l'annuaire.`);
      apres();
    } catch (e) {
      setErreur(messageAgences(e));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Carte className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[16px] font-semibold text-ink">{a.nom}</h3>
          <p className="flex items-start gap-1 text-petit text-ink-muted">
            <MapPin aria-hidden size={14} className="mt-0.5 shrink-0" /> {[a.quartier, a.ville, nomPays(a.pays)].filter(Boolean).join(", ")}
          </p>
        </div>
        <Etiquette ton="neutre">Annuaire</Etiquette>
      </div>
      <dl className="grid gap-x-4 gap-y-1 text-petit sm:grid-cols-2">
        <Ligne nom="Téléphone" valeur={a.telephone || "non publié"} />
        {a.email ? <Ligne nom="E-mail" valeur={a.email} /> : null}
        {a.site ? <Ligne nom="Site" valeur={a.site} /> : null}
        {a.iata ? <Ligne nom="IATA" valeur="oui (selon la source)" /> : null}
        {a.message ? <Ligne nom="Note" valeur={a.message} /> : null}
      </dl>
      <div className="flex flex-wrap gap-2">
        {numero.length >= 10 ? (
          <a
            href={lienWhatsApp(numero, messageInvitation(a.nom, commission))}
            target="_blank"
            rel="noopener noreferrer"
            className="bouton-vert inline-flex min-h-[44px] items-center gap-2 rounded-champ px-4 text-petit font-semibold"
          >
            <MessageCircle aria-hidden size={16} /> Inviter sur WhatsApp
          </a>
        ) : null}
        <a href={lienCarte({ nom: a.nom, adresse: a.quartier, ville: a.ville, pays: a.pays })} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2 rounded-champ border border-line px-3 text-petit font-semibold text-ink hover:border-green-600">
          <MapPin aria-hidden size={16} /> Carte
        </a>
        {a.source ? (
          <a href={a.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2 rounded-champ border border-line px-3 text-petit font-semibold text-ink hover:border-green-600">
            <ExternalLink aria-hidden size={16} /> Source{a.verifieLe ? ` (${dateLongue(a.verifieLe)})` : ""}
          </a>
        ) : null}
        <Bouton variante="secondaire" onClick={() => void retirer()} disabled={enCours} className="min-h-[44px] text-petit">
          Retirer de l&apos;annuaire
        </Bouton>
      </div>
      {erreur ? <Message ton="refus">{erreur}</Message> : null}
    </Carte>
  );
}

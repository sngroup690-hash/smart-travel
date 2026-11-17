"use client";

// Espace d'une agence partenaire : son état (en vérification, validée…), les demandes de billet reçues par
// Smart TRAVEL, ses ventes et la commission due. Seul le compte qui a fait l'inscription l'ouvre (règle de la base).

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, LogOut, MessageCircle, RefreshCw, Ticket, Wallet } from "lucide-react";
import { Badge, Bouton, Carte, Puce, cx } from "@/components/ui/base";
import { EntreeRapide } from "@/components/travel/EntreeRapide";
import { Logo } from "@/components/travel/Coque";
import { useSession } from "@/components/travel/Session";
import {
  STATUTS_AGENCE,
  STATUTS_DEMANDE,
  commissionDe,
  dateLongue,
  ecrireTaux,
  fcfa,
  lienWhatsApp,
  messageAgences,
  messageVersVoyageur,
  nomDestinationDemande,
  nomPays,
  pourcent,
  type DemandeBillet,
  type FicheAgence,
  type MonEspace,
  type StatutDemande,
} from "@/lib/travel/agences";
import { Avis, CHAMP } from "./Champs";

type Filtre = "a_traiter" | "billets" | "toutes";

export function EspaceAgence() {
  const session = useSession();
  const [espace, setEspace] = useState<MonEspace | null>(null);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const lire = useCallback(async () => {
    setEnCours(true);
    setErreur("");
    try {
      const { lireMonEspaceAgence } = await import("@/lib/travel/agences-base");
      setEspace(await lireMonEspaceAgence());
    } catch (e) {
      setErreur(messageAgences(e));
    } finally {
      setEnCours(false);
    }
  }, []);

  useEffect(() => {
    if (session.userId) void lire();
    else setEspace(null);
  }, [session.userId, lire]);

  return (
    <div className="min-h-dvh">
      <header className="verre sticky top-0 z-30 border-b border-line pt-safe">
        <div className="mx-auto flex h-14 max-w-[960px] items-center gap-2 px-4">
          <Link href="/agences" className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2">
            <Logo taille={32} />
            <span className="min-w-0 truncate font-titre text-[16px] font-semibold text-ink">Espace agence</span>
          </Link>
          {session.userId ? (
            <>
              <button type="button" onClick={() => void lire()} aria-label="Actualiser" className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink">
                <RefreshCw aria-hidden size={19} className={enCours ? "animate-spin" : undefined} />
              </button>
              <button type="button" onClick={() => void session.seDeconnecter()} aria-label="Me déconnecter" className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink">
                <LogOut aria-hidden size={19} />
              </button>
            </>
          ) : null}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[960px] flex-col gap-5 px-4 pb-12 pt-5">
        {!session.compteVerifie ? (
          <Attente />
        ) : !session.userId ? (
          <Carte className="mx-auto flex w-full max-w-[480px] flex-col gap-4 p-5">
            <div className="flex flex-col gap-1">
              <h1 className="titre-lueur text-[24px]">Mon espace agence</h1>
              <p className="text-petit text-ink-muted">Entrez le nom du responsable et l&apos;adresse e-mail de votre agence, celle de votre inscription.</p>
            </div>
            <EntreeRapide bouton="Ouvrir mon espace" surEntree={() => undefined} avecNumero={false} />
            <p className="text-mention text-ink-muted">
              Pas encore inscrite ?{" "}
              <Link href="/agences#inscription" className="font-semibold text-green-700 underline">
                Inscrire mon agence
              </Link>
            </p>
          </Carte>
        ) : erreur && !espace ? (
          <div className="flex flex-col gap-3">
            <Avis ton="refus">{erreur}</Avis>
            <Bouton variante="secondaire" onClick={() => void lire()} className="w-fit">
              Réessayer
            </Bouton>
          </div>
        ) : !espace ? (
          <Attente />
        ) : !espace.agence ? (
          <Carte className="flex flex-col gap-3 p-5">
            <h1 className="titre-lueur text-[22px]">Aucune agence sur ce compte</h1>
            <p className="text-petit text-ink-muted">
              Le compte <strong className="break-all text-ink">{espace.email}</strong> n&apos;a pas encore inscrit d&apos;agence. Si votre agence est inscrite avec une autre adresse,
              changez de compte.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/agences#inscription" className="bouton-vert inline-flex min-h-[48px] items-center gap-2 rounded-champ px-5 text-[15px] font-semibold">
                Inscrire mon agence <ArrowRight aria-hidden size={18} />
              </Link>
              <Bouton variante="secondaire" onClick={() => void session.seDeconnecter()}>
                Changer de compte
              </Bouton>
            </div>
          </Carte>
        ) : (
          <Tableau espace={espace} relire={lire} erreur={erreur} />
        )}
      </main>
    </div>
  );
}

function Attente() {
  return (
    <p className="flex items-center gap-2 py-10 text-petit text-ink-muted" aria-busy>
      <Loader2 aria-hidden size={18} className="animate-spin" /> Un instant…
    </p>
  );
}

function Tableau({ espace, relire, erreur }: { espace: MonEspace; relire: () => Promise<void>; erreur: string }) {
  const a = espace.agence as FicheAgence;
  const [filtre, setFiltre] = useState<Filtre>("a_traiter");
  const t = espace.totaux;
  const visibles = useMemo(
    () =>
      espace.demandes.filter((d) =>
        filtre === "toutes" ? true : filtre === "billets" ? d.statut === "billet_emis" : d.statut === "nouvelle" || d.statut === "en_cours",
      ),
    [espace.demandes, filtre],
  );

  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="titre-lueur text-[26px]">{a.nom}</h1>
          <Badge ton={a.statut === "validee" ? "vert" : a.statut === "en_attente" ? "jaune" : "rouge"}>{STATUTS_AGENCE[a.statut]}</Badge>
        </div>
        <p className="text-petit text-ink-muted">
          {a.ville}, {nomPays(a.pays)} · réduction pour les voyageurs Smart TRAVEL : {pourcent(a.reduction)} · commission : {ecrireTaux(a.commissionPourcent, a.commissionFixe)}
        </p>
      </section>

      {erreur ? <Avis ton="refus">{erreur}</Avis> : null}

      {a.statut === "en_attente" ? (
        <Avis ton="info">
          Votre inscription du {dateLongue(a.creeLe)} est en cours de vérification. Smart TRAVEL vous écrit sur WhatsApp au {a.telephone}. Les demandes des voyageurs
          arriveront ici dès la validation.
        </Avis>
      ) : a.statut === "refusee" ? (
        <Avis ton="refus">
          Inscription refusée{a.motif ? ` : ${a.motif}` : ""}.{" "}
          <Link href="/agences#inscription" className="font-semibold underline">
            Corriger mon inscription
          </Link>
        </Avis>
      ) : a.statut === "suspendue" ? (
        <Avis ton="refus">Partenariat suspendu{a.motif ? ` : ${a.motif}` : ""}. Les voyageurs ne vous voient plus ; écrivez à Smart TRAVEL sur WhatsApp.</Avis>
      ) : null}

      <section aria-label="Vos chiffres" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre titre="Demandes reçues" valeur={String(t.demandes)} detail={t.nouvelles ? `${t.nouvelles} nouvelle${t.nouvelles > 1 ? "s" : ""}` : undefined} />
        <Chiffre titre="Billets émis" valeur={String(t.billets)} />
        <Chiffre titre="Ventes" valeur={fcfa(t.ventes)} />
        <Chiffre titre="Commission à verser" valeur={fcfa(t.commissionDue)} detail={t.commissionPayee ? `${fcfa(t.commissionPayee)} déjà réglés` : undefined} phare />
      </section>

      {espace.versement && a.statut === "validee" ? (
        <p className="flex items-start gap-2 rounded-champ border border-line px-3.5 py-3 text-petit text-ink-muted">
          <Wallet aria-hidden size={18} className="mt-0.5 shrink-0 text-green-700" /> {espace.versement}
        </p>
      ) : null}

      <section aria-labelledby="titre-demandes" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titre-demandes" className="text-[18px] font-semibold text-ink">
            Demandes de billet
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer les demandes">
            <Puce active={filtre === "a_traiter"} onClick={() => setFiltre("a_traiter")}>
              À traiter
            </Puce>
            <Puce active={filtre === "billets"} onClick={() => setFiltre("billets")}>
              Billets émis
            </Puce>
            <Puce active={filtre === "toutes"} onClick={() => setFiltre("toutes")}>
              Toutes
            </Puce>
          </div>
        </div>
        {visibles.length === 0 ? (
          <Carte className="text-petit text-ink-muted">
            {espace.demandes.length === 0
              ? a.statut === "validee"
                ? "Aucune demande pour le moment. Les voyageurs de Smart TRAVEL vous verront dans la liste des agences partenaires de votre ville."
                : "Les demandes arriveront ici après la validation de votre agence."
              : "Rien dans ce filtre."}
          </Carte>
        ) : (
          <ul className="flex flex-col gap-3">
            {visibles.map((d) => (
              <li key={d.id}>
                <CarteDemande d={d} agence={a} relire={relire} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Chiffre({ titre, valeur, detail, phare }: { titre: string; valeur: string; detail?: string; phare?: boolean }) {
  return (
    <Carte phare={phare} className="flex min-w-0 flex-col gap-1">
      <p className="text-mention text-ink-muted">{titre}</p>
      <p className="montant truncate font-titre text-[20px] font-bold text-ink sm:text-[22px]">{valeur}</p>
      {detail ? <p className="text-mention text-green-700">{detail}</p> : null}
    </Carte>
  );
}

function CarteDemande({ d, agence, relire }: { d: DemandeBillet; agence: FicheAgence; relire: () => Promise<void> }) {
  const id = useId();
  const [prix, setPrix] = useState(d.prix ? String(d.prix) : "");
  const [note, setNote] = useState(d.noteAgence);
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const reglee = !!d.commissionPayeeLe;
  const modifiable = agence.statut === "validee" && !reglee;
  const prixNombre = Number(prix.replace(/\D/g, ""));
  const apercu = prixNombre > 0 ? commissionDe(prixNombre, agence.commissionPourcent, agence.commissionFixe, d.passagers) : null;
  const numero = d.telephone.replace(/\D/g, "");
  const arrivee = [d.villeArrivee, nomDestinationDemande(d.destination)].filter(Boolean).join(", ");

  async function changer(statut: StatutDemande) {
    if (enCours) return;
    setErreur("");
    if (statut === "billet_emis" && !(prixNombre > 0)) return setErreur("Écrivez le prix total payé pour le billet, en FCFA.");
    setEnCours(true);
    try {
      const { majDemande } = await import("@/lib/travel/agences-base");
      await majDemande(d.id, statut, statut === "billet_emis" ? prixNombre : null, note);
      setOuvert(false);
      await relire();
    } catch (e) {
      setErreur(messageAgences(e));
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
            {d.nom} · {d.passagers} passager{d.passagers > 1 ? "s" : ""}
            {d.dateDepart ? ` · départ le ${dateLongue(d.dateDepart)}` : " · dates à voir"}
            {d.dateDepart ? (d.dateRetour ? `, retour le ${dateLongue(d.dateRetour)}` : ", aller simple") : ""}
          </p>
          {d.message ? <p className="mt-1 text-petit text-ink">« {d.message} »</p> : null}
        </div>
        <Badge ton={d.statut === "billet_emis" ? "vert" : d.statut === "annulee" ? "rouge" : "jaune"}>{STATUTS_DEMANDE[d.statut]}</Badge>
      </div>

      {d.statut === "billet_emis" ? (
        <p className="text-petit text-ink">
          Billet : <strong className="montant">{fcfa(d.prix)}</strong> · commission Smart TRAVEL : <strong className="montant">{fcfa(d.commission)}</strong>
          {reglee ? <span className="text-green-700"> · réglée le {dateLongue(d.commissionPayeeLe)}</span> : <span className="text-ink-muted"> · à verser</span>}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {numero.length >= 10 ? (
          <a
            href={lienWhatsApp(numero, messageVersVoyageur(agence.nom, d))}
            target="_blank"
            rel="noopener noreferrer"
            className="bouton-vert inline-flex min-h-[44px] items-center gap-2 rounded-champ px-4 text-petit font-semibold"
          >
            <MessageCircle aria-hidden size={17} /> Écrire au voyageur ({d.telephone})
          </a>
        ) : null}
        {modifiable ? (
          <Bouton variante="secondaire" onClick={() => setOuvert((v) => !v)} aria-expanded={ouvert} className="min-h-[44px] text-petit">
            <Ticket aria-hidden size={17} /> Mettre à jour
          </Bouton>
        ) : null}
      </div>

      {ouvert && modifiable ? (
        <div className="flex flex-col gap-3 rounded-champ border border-line p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-prix`} className="text-petit font-semibold text-ink">
                Prix total payé par le voyageur (FCFA)
              </label>
              <input id={`${id}-prix`} className={CHAMP} inputMode="numeric" value={prix} onChange={(e) => setPrix(e.target.value)} placeholder="Exemple : 650000" />
              {apercu !== null ? (
                <p className="text-mention text-ink-muted">
                  Commission Smart TRAVEL : <strong className="text-ink">{fcfa(apercu)}</strong> ({ecrireTaux(agence.commissionPourcent, agence.commissionFixe)})
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-note`} className="text-petit font-semibold text-ink">
                Note (compagnie, numéro de réservation…)
              </label>
              <input id={`${id}-note`} className={CHAMP} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </div>
          </div>
          {erreur ? <Avis ton="refus">{erreur}</Avis> : null}
          <div className="flex flex-wrap gap-2">
            <Bouton onClick={() => void changer("billet_emis")} disabled={enCours} className="min-h-[44px] text-petit">
              {enCours ? <Loader2 aria-hidden size={16} className="animate-spin" /> : null} Billet émis
            </Bouton>
            {d.statut !== "en_cours" ? (
              <Bouton variante="secondaire" onClick={() => void changer("en_cours")} disabled={enCours} className="min-h-[44px] text-petit">
                En cours
              </Bouton>
            ) : null}
            {d.statut !== "annulee" ? (
              <Bouton variante="secondaire" onClick={() => void changer("annulee")} disabled={enCours} className={cx("min-h-[44px] text-petit")}>
                Pas de vente (annulée)
              </Bouton>
            ) : null}
          </div>
          <p className="text-mention text-ink-muted">Le prix déclaré sert à calculer la commission. Smart TRAVEL peut demander la preuve du billet.</p>
        </div>
      ) : null}
    </Carte>
  );
}

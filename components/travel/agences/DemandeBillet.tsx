"use client";

// Côté voyageur (demande de Frank, 16/11/2026) : acheter son billet d'avion auprès d'une agence partenaire validée.
// La demande porte une référence « ST-… » ; le numéro de l'agence n'est donné qu'à ce moment-là, pour que chaque
// billet passé par Smart TRAVEL soit noté (et la commission due calculée quand l'agence déclare le billet émis).

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CheckCircle2, ExternalLink, Gift, Loader2, MapPin, MessageCircle, Plane, ShieldAlert, ShieldCheck } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { useSession } from "@/components/travel/Session";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import {
  DESTINATIONS_BILLET,
  PAYS_AGENCES,
  agencesPour,
  dateLongue,
  lienCarte,
  lienWhatsApp,
  messageAgences,
  messageVersAgence,
  nomPays,
  pourcent,
  telephoneInternational,
  type AgenceAnnuaire,
  type AgencePublique,
} from "@/lib/travel/agences";
import { Avis, CHAMP, Champ } from "./Champs";

const AUTRE = "AUTRE";
const aujourdhui = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// Frank (18/11/2026) : on n'achète jamais un billet sans visa. La question du visa vient en premier :
// visa obtenu ou pas besoin → billet ; visa pas encore obtenu ou en cours → pas de billet, seulement une réservation
// de vol (sans achat) pour le dossier de visa, et les liens pour préparer le visa.
type EtatVisa = "obtenu" | "pas-besoin" | "en-cours" | "pas-encore";
const VISAS: { code: EtatVisa; titre: string; detail: string }[] = [
  { code: "obtenu", titre: "J'ai mon visa", detail: "Il m'a été accordé" },
  { code: "pas-besoin", titre: "Pas besoin de visa", detail: "Mon passeport suffit pour ce pays" },
  { code: "en-cours", titre: "Ma demande est en cours", detail: "J'attends la réponse" },
  { code: "pas-encore", titre: "Pas encore", detail: "Je n'ai pas commencé" },
];
const libelleVisa = (v: EtatVisa) =>
  v === "obtenu" ? "Visa : déjà obtenu." : v === "pas-besoin" ? "Visa : pas nécessaire pour ce pays." : v === "en-cours" ? "Visa : demande en cours." : "Visa : pas encore demandé.";

type Resultat = { reference: string; agence: { nom: string; ville: string; telephone: string } | null; reduction: number; message: string; telephone: string };

export function DemandeBillet({ destinationDepart }: { destinationDepart: string | null }) {
  const id = useId();
  const session = useSession();
  const r = session.reponses;

  // Préremplissage avec ce que le site sait de la personne (profil d'abord, puis compte). Ces informations
  // arrivent l'une après l'autre : tant que la personne n'a pas touché un champ, il suit la meilleure valeur connue.
  const [saisi, setSaisi] = useState<Partial<Record<"destination" | "villeArrivee" | "paysDepart" | "villeDepart" | "nom" | "telephone" | "email", string>>>({});
  const saisir = (cle: keyof typeof saisi) => (valeur: string) => setSaisi((s) => ({ ...s, [cle]: valeur }));
  const destParDefaut = DESTINATIONS_BILLET.find((d) => d.code === (destinationDepart ?? r.destination ?? ""))?.code ?? "";
  const destination = saisi.destination ?? destParDefaut;
  const villeArrivee = saisi.villeArrivee ?? DESTINATIONS_BILLET.find((d) => d.code === destination)?.ville ?? "";
  const paysDepart = saisi.paysDepart ?? (r.paysDepart && PAYS_AGENCES.some((p) => p.code === r.paysDepart) ? r.paysDepart : "CM");
  const villeDepart = saisi.villeDepart ?? r.villeDepart ?? "";
  const nom = saisi.nom ?? (session.nom || session.nomCompte || "");
  const telephone = saisi.telephone ?? (session.telephone || session.telephoneCompte || "");
  const email = saisi.email ?? session.email ?? "";

  const [agences, setAgences] = useState<AgencePublique[] | null>(null);
  const [annuaire, setAnnuaire] = useState<AgenceAnnuaire[]>([]);
  const [autreDestination, setAutreDestination] = useState("");
  const [dateDepart, setDateDepart] = useState("");
  const [dateRetour, setDateRetour] = useState("");
  const [passagers, setPassagers] = useState(1);
  const [message, setMessage] = useState("");
  const [agence, setAgence] = useState<string>("");
  const [visa, setVisa] = useState<EtatVisa | null>(null);
  // Sans visa accordé : une réservation de vol pour le dossier, jamais un achat.
  const reservation = visa === "en-cours" || visa === "pas-encore";
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const setPaysDepart = saisir("paysDepart");
  const setVilleDepart = saisir("villeDepart");
  const setVilleArrivee = saisir("villeArrivee");
  const setNom = saisir("nom");
  const setTelephone = saisir("telephone");
  const setEmail = saisir("email");

  useEffect(() => {
    import("@/lib/travel/agences-base")
      .then(({ lireAgencesPubliques }) => lireAgencesPubliques())
      .then(setAgences)
      .catch(() => setAgences([]));
    import("@/lib/travel/agences-base")
      .then(({ lireAnnuaire }) => lireAnnuaire())
      .then(setAnnuaire)
      .catch(() => setAnnuaire([]));
  }, []);

  const pays = PAYS_AGENCES.find((p) => p.code === paysDepart);
  const triees = useMemo(() => agencesPour(agences ?? [], paysDepart, villeDepart, destination && destination !== AUTRE ? destination : null), [agences, paysDepart, villeDepart, destination]);
  // On ne propose que les agences du pays de départ (on achète son billet là où l'on vit).
  const proches = triees.filter((a) => a.pays === paysDepart);

  function choisirDestination(code: string) {
    // La ville d'arrivée suit le pays choisi.
    setSaisi((s) => ({ ...s, destination: code, villeArrivee: DESTINATIONS_BILLET.find((x) => x.code === code)?.ville ?? "" }));
  }

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (enCours) return;
    setErreur("");
    if (!visa) return setErreur("Dites-nous d'abord où en est votre visa.");
    const dest = destination === AUTRE ? autreDestination.trim() : destination;
    if (!dest || dest.length < 2) return setErreur("Choisissez votre destination.");
    if (villeDepart.trim().length < 2) return setErreur("Écrivez la ville d'où vous partez.");
    if (nom.replace(/[^\p{L}]/gu, "").length < 2) return setErreur("Écrivez votre nom.");
    const tel = telephoneInternational(telephone, paysDepart);
    if (!tel) return setErreur("Écrivez un numéro WhatsApp valide.");
    if (dateDepart && dateRetour && dateRetour < dateDepart) return setErreur("La date de retour doit venir après la date de départ.");
    setEnCours(true);
    try {
      const { demanderBillet } = await import("@/lib/travel/agences-base");
      const choisie = proches.some((a) => a.id === agence) ? agence : null;
      const reduction = proches.find((a) => a.id === choisie)?.reduction ?? 0;
      const d = {
        agence: choisie,
        nom: nom.trim(),
        telephone: tel,
        email: email.trim(),
        depart_pays: paysDepart,
        depart_ville: villeDepart.trim(),
        destination: dest,
        ville_arrivee: villeArrivee.trim(),
        date_depart: dateDepart,
        date_retour: dateRetour,
        passagers,
        // le statut du visa et le type de demande partent avec la demande, pour l'agence
        message: [reservation ? "RÉSERVATION DE VOL POUR LE DOSSIER DE VISA (pas d'achat de billet)." : "", libelleVisa(visa), message.trim()].filter(Boolean).join(" "),
      };
      const rep = await demanderBillet(d);
      setResultat({
        reference: rep.reference,
        agence: rep.agence,
        reduction,
        telephone: tel,
        message: messageVersAgence(rep.reference, { nom: d.nom, departVille: d.depart_ville, destination: dest, villeArrivee: d.ville_arrivee, dateDepart: dateDepart || null, dateRetour: dateRetour || null, passagers, reduction, visa, reservation }),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErreur(messageAgences(err));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="min-h-dvh">
      <EnTetePublic />
      <main className="mx-auto flex w-full max-w-[760px] flex-col gap-6 px-4 pb-12 pt-4">
        <section className="flex flex-col gap-3">
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-mention font-semibold text-green-700">
            <Plane aria-hidden size={16} /> Billet d&apos;avion
          </p>
          <h1 className="titre-lueur font-titre text-[30px] font-bold leading-[1.1] sm:text-[40px]">
            {reservation ? "Votre réservation de vol pour le dossier de visa" : "Achetez votre billet auprès d'une agence partenaire"}
          </h1>
          <p className="text-[16px] text-ink-muted">
            Dites-nous votre trajet : une agence de voyage partenaire, vérifiée par Smart TRAVEL, vous fait ses propositions sur WhatsApp, avec une réduction réservée aux
            voyageurs Smart TRAVEL. Vous payez l&apos;agence directement ; Smart TRAVEL ne vous facture rien.
          </p>
        </section>

        {!resultat ? (
          <Carte className="p-5 sm:p-6">
            <p className="text-[17px] font-semibold text-ink">1. Où en est votre visa ?</p>
            <p className="mt-1 text-petit text-ink-muted">Un billet acheté avant le visa est souvent perdu si le visa est refusé.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {VISAS.map((v) => (
                <button
                  key={v.code}
                  type="button"
                  aria-pressed={visa === v.code}
                  onClick={() => {
                    setVisa(v.code);
                    setErreur("");
                  }}
                  className={cx(
                    "flex min-h-[56px] flex-col items-start justify-center rounded-champ border px-4 py-2.5 text-left transition",
                    visa === v.code ? "border-green-600 bg-green-100" : "border-line bg-white hover:border-green-600",
                    !visa && "q-manque",
                  )}
                >
                  <span className="text-[15px] font-semibold text-ink">{v.titre}</span>
                  <span className="text-mention text-ink-muted">{v.detail}</span>
                </button>
              ))}
            </div>
            {reservation ? (
              <div role="status" className="mt-4 flex gap-3 rounded-champ border border-yellow-500 bg-yellow-100 p-4">
                <ShieldAlert aria-hidden size={22} className="mt-0.5 shrink-0 text-yellow-500" />
                <div className="min-w-0 text-petit text-ink">
                  <p className="font-semibold">N&apos;achetez pas encore votre billet.</p>
                  <p className="mt-1">
                    Tant que le visa n&apos;est pas accordé, vous risquez de perdre votre argent. Beaucoup de consulats demandent seulement une <strong>réservation de vol</strong> (sans
                    paiement du billet) dans le dossier : l&apos;agence peut vous la préparer ci-dessous.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href="/guide" className="inline-flex min-h-[40px] items-center rounded-full bg-green-600 px-4 text-petit font-semibold text-on-green">
                      Préparer mon visa
                    </Link>
                    <Link href="/parcours" className="inline-flex min-h-[40px] items-center rounded-full border border-line bg-white px-4 text-petit font-semibold text-ink">
                      Ma feuille de route
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}
            {/* Sans visa et transports (18/11/2026). */}
            <p className="mt-3 text-petit text-ink-muted">
              Vous ne savez pas si votre passeport suffit ?{" "}
              <Link href="/sans-visa" className="font-semibold text-green-700 underline">
                Voir les pays où vous pouvez aller sans visa
              </Link>
              {" · "}
              <Link href="/transports" className="font-semibold text-green-700 underline">
                Voyager dans votre pays (car, train, avion)
              </Link>
            </p>
          </Carte>
        ) : null}

        {resultat ? (
          <Confirmation r={resultat} recommencer={() => setResultat(null)} />
        ) : !visa ? null : (
          <Carte className="p-5 sm:p-6">
            <p className="mb-3 text-[17px] font-semibold text-ink">{reservation ? "2. Votre réservation de vol (sans achat)" : "2. Votre billet"}</p>
            <form onSubmit={envoyer} noValidate className="flex flex-col gap-5">
              <fieldset className="grid gap-4 sm:grid-cols-2">
                <legend className="mb-3 text-[17px] font-semibold text-ink">Votre trajet</legend>
                <Champ id={`${id}-pays`} libelle="Pays de départ" obligatoire>
                  <select id={`${id}-pays`} className={CHAMP} value={paysDepart} onChange={(e) => setPaysDepart(e.target.value)}>
                    {PAYS_AGENCES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.nom}
                      </option>
                    ))}
                  </select>
                </Champ>
                <Champ id={`${id}-ville`} libelle="Ville de départ" obligatoire>
                  <input id={`${id}-ville`} className={CHAMP} list={`${id}-villes`} value={villeDepart} onChange={(e) => setVilleDepart(e.target.value)} placeholder={pays?.villes[0] ?? "Douala"} maxLength={80} />
                  <datalist id={`${id}-villes`}>
                    {(pays?.villes ?? []).map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </Champ>
                <Champ id={`${id}-dest`} libelle="Destination" obligatoire>
                  <select id={`${id}-dest`} className={CHAMP} value={destination} onChange={(e) => choisirDestination(e.target.value)}>
                    <option value="">Choisissez un pays</option>
                    {DESTINATIONS_BILLET.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.nom}
                      </option>
                    ))}
                    <option value={AUTRE}>Un autre pays</option>
                  </select>
                </Champ>
                {destination === AUTRE ? (
                  <Champ id={`${id}-autre`} libelle="Quel pays ?" obligatoire>
                    <input id={`${id}-autre`} className={CHAMP} value={autreDestination} onChange={(e) => setAutreDestination(e.target.value)} maxLength={80} />
                  </Champ>
                ) : null}
                <Champ id={`${id}-arrivee`} libelle="Ville d'arrivée">
                  <input id={`${id}-arrivee`} className={CHAMP} value={villeArrivee} onChange={(e) => setVilleArrivee(e.target.value)} maxLength={80} />
                </Champ>
                <Champ id={`${id}-aller`} libelle="Date de départ" aide="Laissez vide si vous ne savez pas encore.">
                  <input id={`${id}-aller`} type="date" className={CHAMP} min={aujourdhui()} value={dateDepart} onChange={(e) => setDateDepart(e.target.value)} />
                </Champ>
                <Champ id={`${id}-retour`} libelle="Date de retour" aide="Vide = aller simple.">
                  <input id={`${id}-retour`} type="date" className={CHAMP} min={dateDepart || aujourdhui()} value={dateRetour} onChange={(e) => setDateRetour(e.target.value)} />
                </Champ>
                <Champ id={`${id}-pass`} libelle="Passagers" obligatoire>
                  <select id={`${id}-pass`} className={CHAMP} value={passagers} onChange={(e) => setPassagers(Number(e.target.value))}>
                    {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </Champ>
              </fieldset>

              <fieldset className="grid gap-4 sm:grid-cols-2">
                <legend className="mb-3 text-[17px] font-semibold text-ink">Vous</legend>
                <Champ id={`${id}-nom`} libelle="Votre nom" obligatoire>
                  <input id={`${id}-nom`} className={CHAMP} value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" maxLength={80} />
                </Champ>
                <Champ id={`${id}-tel`} libelle="Votre numéro WhatsApp" obligatoire>
                  <input id={`${id}-tel`} className={CHAMP} type="tel" inputMode="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="6 77 12 34 56" autoComplete="tel" maxLength={24} />
                </Champ>
                <Champ id={`${id}-email`} libelle="Votre e-mail" className="sm:col-span-2">
                  <input id={`${id}-email`} className={CHAMP} type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={160} />
                </Champ>
                <Champ id={`${id}-msg`} libelle="Précisions pour l'agence" className="sm:col-span-2">
                  <textarea
                    id={`${id}-msg`}
                    className={cx(CHAMP, "min-h-[84px] py-3")}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Exemple : bagages en plus, dates souples, compagnie préférée"
                    maxLength={1000}
                  />
                </Champ>
              </fieldset>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[17px] font-semibold text-ink">L&apos;agence</legend>
                {agences === null ? (
                  <p className="flex items-center gap-2 text-petit text-ink-muted" aria-busy>
                    <Loader2 aria-hidden size={16} className="animate-spin" /> Recherche des agences partenaires…
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {proches.map((a) => (
                      <ChoixAgence key={a.id} nom={`${id}-agence`} actif={agence === a.id} choisir={() => setAgence(a.id)}>
                        <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                          {a.nom}
                          {a.reduction > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#ffd43b] px-2 py-0.5 text-mention font-bold text-[#1a1500]">
                              <Gift aria-hidden size={13} /> -{pourcent(a.reduction)} avec Smart TRAVEL
                            </span>
                          ) : null}
                          {a.iata ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-mention text-green-700">
                              <BadgeCheck aria-hidden size={13} /> IATA
                            </span>
                          ) : null}
                        </span>
                        <span className="flex items-center gap-1 text-mention text-ink-muted">
                          <MapPin aria-hidden size={13} /> {[a.quartier, a.ville, nomPays(a.pays)].filter(Boolean).join(", ")}
                        </span>
                        {a.compagnies ? <span className="text-mention text-ink-muted">{a.compagnies}</span> : null}
                      </ChoixAgence>
                    ))}
                    <ChoixAgence nom={`${id}-agence`} actif={!proches.some((a) => a.id === agence)} choisir={() => setAgence("")}>
                      <span className="font-semibold text-ink">{proches.length ? "Laisser Smart TRAVEL choisir l'agence" : "Smart TRAVEL choisit pour vous une agence vérifiée"}</span>
                      <span className="text-mention text-ink-muted">Nous transmettons votre demande à une agence partenaire, qui vous écrit sur WhatsApp.</span>
                    </ChoixAgence>
                  </div>
                )}
              </fieldset>

              {erreur ? <Avis ton="refus">{erreur}</Avis> : null}
              <Bouton type="submit" disabled={enCours} className="w-full">
                {enCours ? <Loader2 aria-hidden size={18} className="animate-spin" /> : <Plane aria-hidden size={18} />}
                {reservation ? "Demander ma réservation de vol" : "Envoyer ma demande de billet"}
              </Bouton>
            </form>
          </Carte>
        )}

        <Annuaire agences={annuaire} pays={paysDepart} ville={villeDepart} />

        <Carte className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-ink">
            <ShieldCheck aria-hidden size={18} className="text-green-700" /> Avant de payer votre billet (seulement avec le visa)
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-petit text-ink-muted">
            <li>Demandez le détail du prix : billet, taxes et frais de l&apos;agence.</li>
            <li>Avec votre code de réservation, vérifiez le billet sur le site de la compagnie aérienne.</li>
            <li>Payez seulement l&apos;agence. Smart TRAVEL ne vous demandera jamais d&apos;argent pour un billet.</li>
          </ul>
        </Carte>

        <p className="text-petit text-ink-muted">
          Vous êtes une agence de voyage ?{" "}
          <Link href="/agences" className="font-semibold text-green-700 underline">
            Devenez partenaire de Smart TRAVEL
          </Link>
        </p>
        <PiedPublic />
      </main>
    </div>
  );
}

function ChoixAgence({ nom, actif, choisir, children }: { nom: string; actif: boolean; choisir: () => void; children: React.ReactNode }) {
  return (
    <label className={cx("flex cursor-pointer items-start gap-3 rounded-champ border p-3.5 transition-colors", actif ? "border-green-600 bg-green-100" : "border-line hover:border-green-600")}>
      <input type="radio" name={nom} checked={actif} onChange={choisir} className="mt-1 h-5 w-5 shrink-0 accent-green-600" />
      <span className="flex min-w-0 flex-col gap-0.5">{children}</span>
    </label>
  );
}

function Confirmation({ r, recommencer }: { r: Resultat; recommencer: () => void }) {
  return (
    <Carte phare className="flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <CheckCircle2 aria-hidden size={28} className="shrink-0 text-green-700" />
        <div className="flex flex-col gap-1">
          <h2 className="text-[20px] font-semibold text-ink">Demande envoyée</h2>
          <p className="text-petit text-ink-muted">
            Votre référence : <strong className="font-titre text-[18px] text-ink">{r.reference}</strong>. Gardez-la : elle vous suit jusqu&apos;à l&apos;achat du billet.
          </p>
        </div>
      </div>
      {r.agence ? (
        <>
          <p className="text-petit text-ink">
            <strong>{r.agence.nom}</strong> ({r.agence.ville}) a reçu votre demande dans son espace. Pour aller plus vite, envoyez-la aussi sur WhatsApp :
          </p>
          <a href={lienWhatsApp(r.agence.telephone, r.message)} target="_blank" rel="noopener noreferrer" className="bouton-vert inline-flex min-h-[52px] items-center justify-center gap-2 rounded-champ px-5 text-[15px] font-semibold">
            <MessageCircle aria-hidden size={19} /> Écrire à {r.agence.nom} sur WhatsApp
          </a>
          <p className="text-mention text-ink-muted">Numéro de l&apos;agence : {r.agence.telephone}</p>
          {r.reduction > 0 ? (
            <p className="flex items-start gap-2 rounded-champ bg-yellow-100 px-3.5 py-3 text-petit text-ink">
              <Gift aria-hidden size={18} className="mt-0.5 shrink-0" />
              <span>
                Réduction Smart TRAVEL : <strong>{pourcent(r.reduction)}</strong> sur le prix du billet. Donnez votre référence {r.reference} à l&apos;agence pour l&apos;obtenir.
              </span>
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-petit text-ink">Smart TRAVEL transmet votre demande à une agence partenaire vérifiée. Elle vous écrit sur WhatsApp au {r.telephone}.</p>
      )}
      <button type="button" onClick={recommencer} className="w-fit text-petit font-semibold text-green-700 underline">
        Faire une autre demande
      </button>
    </Carte>
  );
}

/**
 * L'annuaire : les agences de voyage trouvées sur des pages publiques, dans le pays du voyageur (sa ville d'abord).
 * Elles ne sont pas encore partenaires : ni réduction Smart TRAVEL, ni suivi de la demande. Pas de numéro ici.
 */
function Annuaire({ agences, pays, ville }: { agences: AgenceAnnuaire[]; pays: string; ville: string }) {
  const [tout, setTout] = useState(false);
  const villeN = ville.trim().toLowerCase();
  const du = agences.filter((a) => a.pays === pays).sort((a, b) => Number(b.ville.toLowerCase() === villeN) - Number(a.ville.toLowerCase() === villeN) || a.ville.localeCompare(b.ville, "fr") || a.nom.localeCompare(b.nom, "fr"));
  if (du.length === 0) return null;
  const visibles = tout ? du : du.slice(0, 8);
  const villes = new Set(du.map((a) => a.ville)).size;
  return (
    <section aria-labelledby="titre-annuaire" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="titre-annuaire" className="text-[18px] font-semibold text-ink">
          Autres agences de voyage : {nomPays(pays)}
        </h2>
        <p className="text-petit text-ink-muted">
          {du.length} agence{du.length > 1 ? "s" : ""} dans {villes} ville{villes > 1 ? "s" : ""}, relevée{du.length > 1 ? "s" : ""} sur des annuaires publics. Elles ne sont pas encore
          partenaires de Smart TRAVEL : pas de réduction réservée, pas de suivi de votre demande. Pour avoir la réduction, envoyez votre demande ci-dessus : elle part vers une agence partenaire.
        </p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {visibles.map((a) => (
          <li key={a.id}>
            <Carte className="flex h-full flex-col gap-1 p-3.5">
              <span className="font-semibold text-ink">{a.nom}</span>
              <span className="flex items-start gap-1 text-mention text-ink-muted">
                <MapPin aria-hidden size={13} className="mt-0.5 shrink-0" /> {[a.adresse, a.ville].filter(Boolean).join(", ")}
              </span>
              <span className="mt-auto flex flex-wrap gap-x-3 pt-1 text-mention">
                <a href={lienCarte(a)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-green-700 underline">
                  Voir sur la carte
                </a>
                {a.source ? (
                  <a href={a.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[32px] items-center gap-1 text-ink-muted underline">
                    Source{a.verifieLe ? ` (${dateLongue(a.verifieLe)})` : ""} <ExternalLink aria-hidden size={12} />
                  </a>
                ) : null}
              </span>
            </Carte>
          </li>
        ))}
      </ul>
      {du.length > visibles.length ? (
        <button type="button" onClick={() => setTout(true)} className="w-fit text-petit font-semibold text-green-700 underline">
          Voir les {du.length} agences
        </button>
      ) : null}
    </section>
  );
}

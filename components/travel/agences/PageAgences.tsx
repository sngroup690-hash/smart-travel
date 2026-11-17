"use client";

// Page publique des agences de voyage (demande de Frank, 16/11/2026) : présenter le partenariat, puis inscrire
// l'agence en deux temps — 1) le compte (nom + e-mail, ou code reçu par e-mail si le compte existe déjà),
// 2) la fiche de l'agence. Smart TRAVEL valide ensuite l'agence dans /admin/agences.

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Banknote, ClipboardList, Gift, Loader2, LogOut, MessageCircle, ShieldCheck, Ticket, Wallet } from "lucide-react";
import { Bouton, Carte, Puce, cx } from "@/components/ui/base";
import { EntreeRapide } from "@/components/travel/EntreeRapide";
import { useSession } from "@/components/travel/Session";
import { EnTetePublic, PiedPublic } from "@/components/travel/vitrine/Coque";
import { DESTINATIONS_BILLET, PAYS_AGENCES, STATUTS_AGENCE, ecrireTaux, messageAgences, pourcent, telephoneInternational, type Conditions, type FicheAgence } from "@/lib/travel/agences";
import { Avis, CHAMP, Champ } from "./Champs";

const ETAPES = [
  { Icone: ClipboardList, titre: "Inscrivez votre agence", texte: "Gratuit. Le nom, la ville, un numéro WhatsApp, la réduction que vous accordez à nos voyageurs et, si vous l'avez, votre registre de commerce." },
  { Icone: ShieldCheck, titre: "Smart TRAVEL vérifie", texte: "Nous contrôlons l'agence et vous écrivons sur WhatsApp. Seules les agences validées sont montrées aux voyageurs." },
  { Icone: MessageCircle, titre: "Nous vendons vos billets", texte: "Smart TRAVEL présente votre agence et votre réduction à ses voyageurs. Chaque demande arrive dans votre espace et sur votre WhatsApp, avec une référence « ST-… »." },
  { Icone: Ticket, titre: "Vous émettez, vous encaissez", texte: "Vous appliquez la réduction, émettez le billet et notez la vente dans votre espace : la commission de Smart TRAVEL se calcule toute seule." },
];

type Fiche = {
  nom: string;
  pays: string;
  ville: string;
  quartier: string;
  responsable: string;
  telephone: string;
  rccm: string;
  licence: string;
  iata: boolean;
  compagnies: string;
  destinations: string[];
  site: string;
  message: string;
  reduction: string;
};

const FICHE_VIDE: Fiche = { nom: "", pays: "CM", ville: "", quartier: "", responsable: "", telephone: "", rccm: "", licence: "", iata: false, compagnies: "", destinations: [], site: "", message: "", reduction: "" };

function depuisAgence(a: FicheAgence): Fiche {
  return { ...FICHE_VIDE, nom: a.nom, pays: a.pays || "CM", ville: a.ville, quartier: a.quartier, responsable: a.responsable, telephone: a.telephone, iata: a.iata, compagnies: a.compagnies, destinations: a.destinations, reduction: a.reduction > 0 ? String(a.reduction).replace(".", ",") : "" };
}

export function PageAgences() {
  const [conditions, setConditions] = useState<Conditions | null>(null);

  useEffect(() => {
    import("@/lib/travel/agences-base")
      .then(({ lireConditionsAgences }) => lireConditionsAgences())
      .then(setConditions)
      .catch(() => setConditions(null));
  }, []);

  const taux = conditions ? ecrireTaux(conditions.commissionPourcent, conditions.commissionFixe) : null;

  return (
    <div className="min-h-dvh">
      <EnTetePublic />
      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-10 px-4 pb-12 pt-4">
        <section className="flex flex-col gap-4 pt-4 lg:max-w-[760px]">
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-mention font-semibold text-green-700">
            <BadgeCheck aria-hidden size={16} /> Agences de voyage et vendeurs de billets d&apos;avion
          </p>
          <h1 className="titre-lueur font-titre text-[34px] font-bold leading-[1.08] sm:text-[48px]">Nous vendons vos billets d&apos;avion à nos voyageurs</h1>
          <p className="max-w-[60ch] text-[17px] text-ink-muted">
            Smart TRAVEL accompagne des Africains qui préparent un départ à l&apos;étranger : études, travail, langue ou voyage. Quand leur projet est prêt, ils
            ont besoin d&apos;un billet. Nous leur vendons vos billets, avec une réduction réservée aux voyageurs Smart TRAVEL, et nous recevons une commission sur
            chaque billet vendu.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#inscription" className="bouton-vert inline-flex min-h-[48px] items-center gap-2 rounded-champ px-5 text-[15px] font-semibold">
              Inscrire mon agence <ArrowRight aria-hidden size={18} />
            </a>
            <Link href="/agences/espace" className="inline-flex min-h-[48px] items-center gap-2 rounded-champ border border-line px-5 text-[15px] font-semibold text-ink hover:border-green-600">
              Mon espace agence
            </Link>
          </div>
        </section>

        <section aria-labelledby="titre-etapes" className="flex flex-col gap-4">
          <h2 id="titre-etapes" className="font-titre text-[22px] font-bold text-ink">Comment ça marche</h2>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ETAPES.map(({ Icone, titre, texte }, i) => (
              <li key={titre}>
                <Carte className="flex h-full flex-col gap-2">
                  <span className="flex items-center gap-2 text-mention font-semibold text-green-700">
                    <Icone aria-hidden size={18} /> Étape {i + 1}
                  </span>
                  <h3 className="text-[16px] font-semibold text-ink">{titre}</h3>
                  <p className="text-petit text-ink-muted">{texte}</p>
                </Carte>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="titre-conditions" className="grid gap-3 lg:grid-cols-3">
          <h2 id="titre-conditions" className="sr-only">
            Les conditions
          </h2>
          <Carte phare className="flex flex-col gap-2">
            <Wallet aria-hidden size={22} className="text-green-700" />
            <h3 className="text-[16px] font-semibold text-ink">La commission de Smart TRAVEL</h3>
            <p className="text-petit text-ink-muted">
              {taux ? (
                <>
                  <strong className="text-ink">{taux}</strong>, seulement sur les billets vendus à un voyageur venu par Smart TRAVEL. Rien à payer pour s&apos;inscrire, rien
                  sur vos autres clients.
                </>
              ) : (
                "Un pourcentage du prix, seulement sur les billets vendus à un voyageur venu par Smart TRAVEL. Rien à payer pour s'inscrire."
              )}
            </p>
          </Carte>
          <Carte className="flex flex-col gap-2">
            <Banknote aria-hidden size={22} className="text-green-700" />
            <h3 className="text-[16px] font-semibold text-ink">Vous encaissez vous-même</h3>
            <p className="text-petit text-ink-muted">
              Le voyageur paie le billet à votre agence, comme d&apos;habitude. Smart TRAVEL ne touche jamais l&apos;argent de vos clients. {conditions?.versement ?? ""}
            </p>
          </Carte>
          <Carte className="flex flex-col gap-2">
            <Gift aria-hidden size={22} className="text-green-700" />
            <h3 className="text-[16px] font-semibold text-ink">Une réduction pour nos voyageurs</h3>
            <p className="text-petit text-ink-muted">
              Vous accordez aux voyageurs Smart TRAVEL une réduction sur votre prix habituel. Vous choisissez son montant
              {conditions && conditions.reductionMinimum > 0 ? ` (au moins ${pourcent(conditions.reductionMinimum)})` : ""} ; elle est affichée sur votre fiche, c&apos;est ce qui
              fait choisir votre agence.
            </p>
          </Carte>
        </section>

        <Politique conditions={conditions} taux={taux} />

        <section id="inscription" aria-labelledby="titre-inscription" className="scroll-mt-6">
          <Carte className="mx-auto flex w-full max-w-[760px] flex-col gap-5 p-5 sm:p-6">
            <div className="flex flex-col gap-1">
              <h2 id="titre-inscription" className="font-titre text-[22px] font-bold text-ink">
                Inscrire mon agence
              </h2>
              <p className="text-petit text-ink-muted">Deux minutes. Smart TRAVEL vérifie chaque agence avant de la montrer aux voyageurs.</p>
            </div>
            <Inscription conditions={conditions} />
          </Carte>
        </section>

        <PiedPublic />
      </main>
    </div>
  );
}

function Inscription({ conditions }: { conditions: Conditions | null }) {
  const session = useSession();
  const [existante, setExistante] = useState<FicheAgence | null | undefined>(undefined);
  const [erreurLecture, setErreurLecture] = useState("");

  useEffect(() => {
    if (!session.userId) {
      setExistante(undefined);
      return;
    }
    let vivant = true;
    setExistante(undefined);
    import("@/lib/travel/agences-base")
      .then(({ lireMonEspaceAgence }) => lireMonEspaceAgence())
      .then((e) => vivant && setExistante(e.agence))
      .catch((e) => {
        if (!vivant) return;
        setErreurLecture(messageAgences(e));
        setExistante(null);
      });
    return () => {
      vivant = false;
    };
  }, [session.userId]);

  if (!session.compteVerifie) {
    return (
      <p className="flex items-center gap-2 text-petit text-ink-muted" aria-busy>
        <Loader2 aria-hidden size={18} className="animate-spin" /> Un instant…
      </p>
    );
  }

  if (!session.userId) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-petit text-ink">
          <strong>Étape 1 sur 2 : le compte de votre agence.</strong> Le nom du responsable et l&apos;adresse e-mail de l&apos;agence : c&apos;est avec cette adresse que vous
          ouvrirez votre espace agence.
        </p>
        <EntreeRapide bouton="Continuer" surEntree={() => undefined} suiviPub={false} avecNumero={false} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-champ border border-line px-3.5 py-2.5 text-petit">
        <span className="min-w-0 text-ink-muted">
          Compte de l&apos;agence : <strong className="break-all text-ink">{session.email}</strong>
        </span>
        <button type="button" onClick={() => void session.seDeconnecter()} className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-green-700">
          <LogOut aria-hidden size={16} /> Changer de compte
        </button>
      </div>
      {existante === undefined ? (
        <p className="flex items-center gap-2 text-petit text-ink-muted" aria-busy>
          <Loader2 aria-hidden size={18} className="animate-spin" /> Un instant…
        </p>
      ) : existante && (existante.statut === "validee" || existante.statut === "suspendue") ? (
        <div className="flex flex-col gap-3">
          <Avis ton="bon">
            {existante.nom} est déjà inscrite ({STATUTS_AGENCE[existante.statut].toLowerCase()}).
          </Avis>
          <Link href="/agences/espace" className="bouton-vert inline-flex min-h-[48px] w-fit items-center gap-2 rounded-champ px-5 text-[15px] font-semibold">
            Ouvrir mon espace agence <ArrowRight aria-hidden size={18} />
          </Link>
        </div>
      ) : (
        <>
          {erreurLecture ? <Avis ton="refus">{erreurLecture}</Avis> : null}
          {existante?.statut === "refusee" ? (
            <Avis ton="info">Votre inscription a été refusée{existante.motif ? ` : ${existante.motif}` : ""}. Corrigez-la puis renvoyez-la.</Avis>
          ) : existante?.statut === "en_attente" ? (
            <Avis ton="info">Votre inscription est en cours de vérification. Vous pouvez encore la corriger.</Avis>
          ) : null}
          <FormulaireAgence depart={existante ? depuisAgence(existante) : { ...FICHE_VIDE, responsable: session.nomCompte || session.nom, telephone: session.telephoneCompte || session.telephone }} conditions={conditions} />
        </>
      )}
    </div>
  );
}

function FormulaireAgence({ depart, conditions }: { depart: Fiche; conditions: Conditions | null }) {
  const id = useId();
  const [f, setF] = useState<Fiche>(depart);
  const [accepte, setAccepte] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [fait, setFait] = useState<string | null>(null);
  const pays = PAYS_AGENCES.find((p) => p.code === f.pays);
  const changer = (morceau: Partial<Fiche>) => setF((v) => ({ ...v, ...morceau }));

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (enCours) return;
    setErreur("");
    if (f.nom.trim().length < 2) return setErreur("Écrivez le nom de votre agence.");
    if (f.ville.trim().length < 2) return setErreur("Écrivez la ville de votre agence.");
    if (f.responsable.replace(/[^\p{L}]/gu, "").length < 2) return setErreur("Écrivez le nom du responsable.");
    const tel = telephoneInternational(f.telephone, f.pays);
    if (!tel) return setErreur("Écrivez un numéro WhatsApp valide.");
    const reduction = Number(f.reduction.replace(",", ".").replace(/[^0-9.]/g, ""));
    if (!(reduction > 0) || reduction > 50) return setErreur("Indiquez la réduction que vous accordez aux voyageurs Smart TRAVEL (en % du prix du billet, plus de 0).");
    if (conditions && reduction < conditions.reductionMinimum) return setErreur(`La réduction doit être d'au moins ${pourcent(conditions.reductionMinimum)} du prix du billet.`);
    if (!accepte) return setErreur("Acceptez les conditions du partenariat pour envoyer votre inscription.");
    setEnCours(true);
    try {
      const { inscrireAgence } = await import("@/lib/travel/agences-base");
      const r = await inscrireAgence({ ...f, telephone: tel, accepte });
      setFait(r.nom);
    } catch (err) {
      setErreur(messageAgences(err));
    } finally {
      setEnCours(false);
    }
  }

  if (fait) {
    return (
      <div className="flex flex-col gap-3">
        <Avis ton="bon">
          Inscription reçue pour {fait}. Smart TRAVEL vérifie votre agence et vous écrit sur WhatsApp. Dès la validation, les voyageurs pourront vous envoyer leurs demandes.
        </Avis>
        <Link href="/agences/espace" className="bouton-vert inline-flex min-h-[48px] w-fit items-center gap-2 rounded-champ px-5 text-[15px] font-semibold">
          Ouvrir mon espace agence <ArrowRight aria-hidden size={18} />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={envoyer} noValidate className="flex flex-col gap-4">
      <p className="text-petit text-ink">
        <strong>Étape 2 sur 2 : votre agence.</strong>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ id={`${id}-nom`} libelle="Nom de l'agence" obligatoire className="sm:col-span-2">
          <input id={`${id}-nom`} className={CHAMP} value={f.nom} onChange={(e) => changer({ nom: e.target.value })} autoComplete="organization" maxLength={120} required />
        </Champ>
        <Champ id={`${id}-pays`} libelle="Pays" obligatoire>
          <select id={`${id}-pays`} className={CHAMP} value={f.pays} onChange={(e) => changer({ pays: e.target.value })}>
            {PAYS_AGENCES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.nom}
              </option>
            ))}
          </select>
        </Champ>
        <Champ id={`${id}-ville`} libelle="Ville" obligatoire>
          <input id={`${id}-ville`} className={CHAMP} list={`${id}-villes`} value={f.ville} onChange={(e) => changer({ ville: e.target.value })} maxLength={80} required />
          <datalist id={`${id}-villes`}>
            {(pays?.villes ?? []).map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </Champ>
        <Champ id={`${id}-quartier`} libelle="Quartier ou adresse" className="sm:col-span-2">
          <input id={`${id}-quartier`} className={CHAMP} value={f.quartier} onChange={(e) => changer({ quartier: e.target.value })} placeholder="Exemple : Akwa, rue Joffre" maxLength={160} />
        </Champ>
        <Champ id={`${id}-resp`} libelle="Nom du responsable" obligatoire>
          <input id={`${id}-resp`} className={CHAMP} value={f.responsable} onChange={(e) => changer({ responsable: e.target.value })} autoComplete="name" maxLength={80} required />
        </Champ>
        <Champ id={`${id}-tel`} libelle="Numéro WhatsApp de l'agence" obligatoire aide="Les voyageurs vous écriront à ce numéro.">
          <input id={`${id}-tel`} className={CHAMP} type="tel" inputMode="tel" value={f.telephone} onChange={(e) => changer({ telephone: e.target.value })} placeholder="6 77 12 34 56" autoComplete="tel" maxLength={24} required />
        </Champ>
        <Champ
          id={`${id}-reduc`}
          libelle="Réduction accordée aux voyageurs Smart TRAVEL (en %)"
          obligatoire
          className="sm:col-span-2"
          aide={`Sur votre prix habituel du billet. Exemple : 3 pour 3 %.${conditions && conditions.reductionMinimum > 0 ? ` Au moins ${pourcent(conditions.reductionMinimum)}.` : ""} Elle est affichée aux voyageurs.`}
        >
          <input id={`${id}-reduc`} className={CHAMP} inputMode="decimal" value={f.reduction} onChange={(e) => changer({ reduction: e.target.value })} placeholder="Exemple : 3" maxLength={6} required />
        </Champ>
        <Champ id={`${id}-rccm`} libelle="Registre du commerce (RCCM)">
          <input id={`${id}-rccm`} className={CHAMP} value={f.rccm} onChange={(e) => changer({ rccm: e.target.value })} maxLength={60} />
        </Champ>
        <Champ id={`${id}-licence`} libelle="Licence ou agrément d'agence de voyage">
          <input id={`${id}-licence`} className={CHAMP} value={f.licence} onChange={(e) => changer({ licence: e.target.value })} maxLength={60} />
        </Champ>
        <Champ id={`${id}-comp`} libelle="Compagnies que vous vendez" className="sm:col-span-2">
          <input id={`${id}-comp`} className={CHAMP} value={f.compagnies} onChange={(e) => changer({ compagnies: e.target.value })} placeholder="Exemple : Air France, Brussels Airlines, Ethiopian, Royal Air Maroc" maxLength={300} />
        </Champ>
        <Champ id={`${id}-site`} libelle="Site internet ou page Facebook" className="sm:col-span-2">
          <input id={`${id}-site`} className={CHAMP} value={f.site} onChange={(e) => changer({ site: e.target.value })} inputMode="url" maxLength={200} />
        </Champ>
      </div>

      <label className="flex min-h-[44px] items-start gap-3 text-petit text-ink">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-green-600" checked={f.iata} onChange={(e) => changer({ iata: e.target.checked })} />
        <span>Mon agence est accréditée IATA (elle émet les billets elle-même).</span>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-petit font-semibold text-ink">
          Destinations que vous vendez <span className="font-normal text-ink-muted">(aucune cochée = toutes)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {DESTINATIONS_BILLET.map((d) => {
            const actif = f.destinations.includes(d.code);
            return (
              <Puce key={d.code} active={actif} onClick={() => changer({ destinations: actif ? f.destinations.filter((x) => x !== d.code) : [...f.destinations, d.code] })}>
                {d.nom}
              </Puce>
            );
          })}
        </div>
      </fieldset>

      <Champ id={`${id}-msg`} libelle="Un mot pour Smart TRAVEL">
        <textarea id={`${id}-msg`} className={cx(CHAMP, "min-h-[96px] py-3")} value={f.message} onChange={(e) => changer({ message: e.target.value })} maxLength={1000} />
      </Champ>

      <label className="flex items-start gap-3 rounded-champ border border-line p-3.5 text-petit text-ink">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-green-600" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} />
        <span>
          J&apos;ai lu les{" "}
          <a href="#conditions" className="font-semibold text-green-700 underline">
            conditions du partenariat
          </a>{" "}
          et je les accepte : j&apos;accorde aux voyageurs Smart TRAVEL la réduction indiquée ci-dessus, je verse à Smart TRAVEL{" "}
          {conditions ? <strong>{ecrireTaux(conditions.commissionPourcent, conditions.commissionFixe)}</strong> : "la commission convenue"} sur chaque billet vendu à un voyageur
          venu par Smart TRAVEL (référence « ST-… »), et je note chaque vente dans mon espace agence.
        </span>
      </label>

      {erreur ? <Avis ton="refus">{erreur}</Avis> : null}
      <Bouton type="submit" disabled={enCours} className="w-full sm:w-fit sm:px-6">
        {enCours ? <Loader2 aria-hidden size={18} className="animate-spin" /> : null}
        Envoyer mon inscription
      </Bouton>
    </form>
  );
}

/** La politique du partenariat (demande de Frank, 16/11/2026) : ce que l'agence accepte en s'inscrivant. */
function Politique({ conditions, taux }: { conditions: Conditions | null; taux: string | null }) {
  const minimum = conditions && conditions.reductionMinimum > 0 ? ` d'au moins ${pourcent(conditions.reductionMinimum)}` : "";
  const regles = [
    {
      titre: "Smart TRAVEL vend vos billets",
      texte: "Nous présentons votre agence à nos voyageurs et leur vendons vos billets d'avion : ils vous envoient leur demande depuis Smart TRAVEL, avec une référence « ST-… ».",
    },
    {
      titre: "Une réduction pour les voyageurs Smart TRAVEL",
      texte: `Vous accordez à chaque voyageur venu par Smart TRAVEL une réduction${minimum} sur votre prix habituel du billet. Vous la choisissez à l'inscription ; elle est affichée sur votre fiche et rappelée dans chaque demande.`,
    },
    {
      titre: "La commission de Smart TRAVEL",
      texte: `La commission de Smart TRAVEL est de ${taux ?? "un pourcentage du prix du billet"}, calculée sur le prix réellement payé par le voyageur (après réduction), seulement pour les billets vendus par ce chemin. Rien sur vos autres clients.`,
    },
    {
      titre: "Vous encaissez, puis vous versez la commission",
      texte: `Le voyageur paie le billet à votre agence. ${conditions?.versement || "La commission se verse à Smart TRAVEL par Mobile Money."}`,
    },
    {
      titre: "Chaque vente est notée",
      texte: "Dans votre espace agence, vous notez « billet émis » et le prix payé pour chaque demande. Smart TRAVEL peut demander la preuve du billet (numéro de réservation).",
    },
    { titre: "Des prix clairs", texte: "Vous annoncez au voyageur le détail du prix (billet, taxes, frais de l'agence) avant qu'il paie." },
    {
      titre: "Suspension",
      texte: "Réduction non appliquée, vente non déclarée ou plainte sérieuse d'un voyageur : Smart TRAVEL peut suspendre le partenariat. Vous pouvez aussi arrêter quand vous voulez en écrivant à Smart TRAVEL.",
    },
  ];
  return (
    <section id="conditions" aria-labelledby="titre-politique" className="scroll-mt-6">
      <Carte className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 id="titre-politique" className="font-titre text-[22px] font-bold text-ink">
            Les conditions du partenariat
          </h2>
          <p className="text-petit text-ink-muted">Ce que vous acceptez en inscrivant votre agence. Inscription gratuite.</p>
        </div>
        <ol className="flex flex-col gap-3">
          {regles.map((r, i) => (
            <li key={r.titre} className="flex gap-3">
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-100 text-mention font-bold text-green-700">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-ink">{r.titre}</span>
                <span className="block text-petit text-ink-muted">{r.texte}</span>
              </span>
            </li>
          ))}
        </ol>
      </Carte>
    </section>
  );
}

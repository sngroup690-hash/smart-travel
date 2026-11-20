"use client";

// Fiche d'une personne : profil, compte, accès et abonnement, paiements, feuille de route, emploi, langues,
// et la relance WhatsApp (numéro et message relus avant l'envoi).

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Circle, Mail, MessageCircle, Phone } from "lucide-react";
import { Carte, Progression, TitreCarte, cx } from "@/components/ui/base";
import {
  dateCourte,
  dateHeure,
  detailAcces,
  enErreur,
  entier,
  fcfa,
  ilYA,
  joursAvant,
  LIBELLE_ACCES,
  lienWhatsApp,
  liste,
  meilleurNumero,
  messageAdmin,
  modelesRelance,
  nomDepart,
  nomDestination,
  nomProjetAdmin,
  nombre,
  numeroWhatsApp,
  relancePour,
  texte,
  type FicheClient as Fiche,
} from "@/lib/travel/admin";
import { lireClient, lireReglages, noterRelance } from "@/lib/travel/admin-base";
import { ecrire } from "@/lib/travel/devises";
import { DIPLOMES, SITUATIONS } from "@/lib/travel/pays";
import { DonnerAcces } from "./DonnerAcces";
import { Attente, BadgeAcces, BlocIllisible, Etiquette, Message, Refus, useChargement } from "./briques";

function Ligne({ nom, valeur }: { nom: string; valeur: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
      <dt className="shrink-0 text-petit text-ink-muted">{nom}</dt>
      <dd className="min-w-0 break-words text-right text-[15px] text-ink">{valeur || <span className="text-ink-muted">Non renseigné</span>}</dd>
    </div>
  );
}

const STATUTS_PAIEMENT: Record<string, { nom: string; ton: "vert" | "jaune" | "rouge" }> = {
  reussi: { nom: "Réussi", ton: "vert" },
  en_cours: { nom: "En attente", ton: "jaune" },
  echoue: { nom: "Échoué", ton: "rouge" },
};

const STATUTS_CANDIDATURE: Record<string, string> = { a_envoyer: "À envoyer", envoyee: "Envoyée", relancee: "Relancée", entretien: "Entretien", refusee: "Refusée", acceptee: "Acceptée" };
const MODES_LANGUE: Record<string, string> = { ENTRAINEMENT: "Entraînement", EXAMEN: "Examen blanc", REVISION: "Révision" };

function Relance({ fiche, recharger }: { fiche: Fiche; recharger: () => void }) {
  const p = fiche.profil;
  const maintenant = useMemo(() => new Date(), []);
  const { donnees: reglages } = useChargement(lireReglages, "reglages");
  const compteSmart = !enErreur(fiche.compte_smart) && fiche.compte_smart ? fiche.compte_smart : null;
  const meilleur = meilleurNumero({ telephone: texte(p.telephone), telephone_compte: compteSmart?.telephone ?? "" });
  const propose = numeroWhatsApp(meilleur.numero, texte(p.pays_depart));
  const [numero, setNumero] = useState(propose ? `+${propose}` : meilleur.numero);
  const [message, setMessage] = useState("");
  const [touche, setTouche] = useState(false);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);

  // Le message proposé suit le modèle réglé dans la base, tant que l'administrateur ne l'a pas retouché.
  useEffect(() => {
    if (touche) return;
    setMessage(
      relancePour(
        { nom: texte(p.nom), destination: texte(p.destination), projet: texte(p.projet), acces: fiche.acces, essai_fin: texte(p.essai_fin) || null },
        modelesRelance(reglages?.reglages),
        maintenant,
      ),
    );
  }, [reglages, touche, p, fiche.acces, maintenant]);

  const wa = numeroWhatsApp(numero, texte(p.pays_depart));
  const relances = !enErreur(fiche.relances) && fiche.relances ? fiche.relances : [];

  function noter() {
    noterRelance(fiche.id, message)
      .then(() => {
        setAvis({ ton: "bon", texte: "Relance notée. WhatsApp s'ouvre dans un nouvel onglet : relisez le message puis envoyez-le." });
        recharger();
      })
      .catch((e) => setAvis({ ton: "refus", texte: `WhatsApp s'est ouvert, mais la relance n'a pas pu être notée. ${messageAdmin(e)}` }));
  }

  return (
    <Carte phare className="flex flex-col gap-3">
      <TitreCarte>Relancer sur WhatsApp</TitreCarte>
      <label className="flex flex-col gap-1 text-petit text-ink-muted">
        Numéro WhatsApp, avec l&apos;indicatif du pays
        <input type="tel" inputMode="tel" className="champ montant" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="+237 6 99 00 11 22" />
      </label>
      <p className="text-mention text-ink-muted">
        {meilleur.source === "profil"
          ? "Numéro donné dans son profil Smart TRAVEL."
          : meilleur.source === "compte"
            ? "Numéro de son compte Smart (elle n'en a pas donné dans Smart TRAVEL)."
            : "Cette personne n'a donné aucun numéro. Écrivez-le ici si vous le connaissez, ou relancez-la par e-mail."}
        {numero.trim() && !wa ? " Ce numéro est incomplet : ajoutez l'indicatif du pays." : ""}
      </p>
      <label className="flex flex-col gap-1 text-petit text-ink-muted">
        Message (modifiable avant l&apos;envoi)
        <textarea
          className="champ min-h-[150px] py-3 leading-6"
          value={message}
          onChange={(e) => {
            setTouche(true);
            setMessage(e.target.value);
          }}
        />
      </label>
      {wa ? (
        <a
          href={lienWhatsApp(wa, message)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={noter}
          className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold"
        >
          <MessageCircle aria-hidden size={18} /> Relancer sur WhatsApp
        </a>
      ) : (
        <span className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ border border-line px-4 text-[15px] font-semibold text-ink-muted">
          <MessageCircle aria-hidden size={18} /> Relancer sur WhatsApp
        </span>
      )}
      {avis && <Message ton={avis.ton}>{avis.texte}</Message>}
      {relances.length > 0 ? (
        <div>
          <p className="text-petit font-medium text-ink">Relances déjà faites</p>
          <ul className="mt-1 flex flex-col">
            {relances.map((r) => (
              <li key={r.cree_le} className="border-b border-line py-2 text-petit last:border-b-0">
                <span className="montant text-ink">
                  {dateHeure(r.cree_le)} <span className="text-ink-muted">({ilYA(r.cree_le, maintenant)})</span>
                </span>
                {r.message ? <span className="mt-0.5 line-clamp-2 block text-mention text-ink-muted">{r.message}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-mention text-ink-muted">Aucune relance notée pour cette personne.</p>
      )}
    </Carte>
  );
}

export function FicheClient({ id }: { id: string }) {
  const { donnees: f, erreur, enCours, recharger } = useChargement(() => lireClient(id), `client:${id}`);
  const maintenant = useMemo(() => new Date(), []);

  const retour = (
    <Link href="/admin/clients" className="inline-flex min-h-[44px] items-center gap-2 self-start text-petit font-medium text-green-700 underline">
      <ArrowLeft aria-hidden size={16} /> Tous les clients
    </Link>
  );

  if (!f && enCours) {
    return (
      <div className="flex flex-col gap-4">
        {retour}
        <Attente lignes={4} />
      </div>
    );
  }
  if (!f) {
    return (
      <div className="flex flex-col gap-4">
        {retour}
        <Refus message={erreur ?? "Cette fiche n'a pas pu être lue."} reessayer={recharger} />
      </div>
    );
  }

  const p = f.profil;
  const compte = !enErreur(f.compte) && f.compte ? f.compte : null;
  const compteSmart = !enErreur(f.compte_smart) && f.compte_smart ? f.compte_smart : null;
  const abonnement = f.abonnement && !enErreur(f.abonnement) ? f.abonnement : null;
  const paiements = !enErreur(f.paiements) && f.paiements ? f.paiements : [];
  const feuille = !enErreur(f.feuille) && f.feuille ? f.feuille : null;
  const emploi = !enErreur(f.emploi) && f.emploi ? f.emploi : null;
  const cv = f.cv && !enErreur(f.cv) ? f.cv : null;
  const langues = !enErreur(f.langues) && f.langues ? f.langues : null;
  const illisibles = (
    [
      ["Compte", f.compte],
      ["Compte Smart", f.compte_smart],
      ["Abonnement", f.abonnement],
      ["Paiements", f.paiements],
      ["Feuille de route", f.feuille],
      ["Emploi", f.emploi],
      ["CV", f.cv],
      ["Langues", f.langues],
      ["Relances", f.relances],
    ] as [string, unknown][]
  ).filter(([, b]) => enErreur(b as { erreur: string })) as [string, { erreur: string }][];

  const essaiFin = texte(p.essai_fin) || null;
  const abonnementFin = abonnement ? texte(abonnement.expire_le) || null : null;
  const faites = feuille ? feuille.etapes.filter((e) => e.faite).length : 0;
  const capital = nombre(p.capital);
  const email = compte?.email ?? null;
  const telephone = texte(p.telephone).trim();
  const telephoneCompte = (compteSmart?.telephone ?? "").trim();
  const diplome = DIPLOMES.find((d) => d.code === p.diplome)?.nom ?? texte(p.diplome);
  const situation = SITUATIONS.find((s) => s.code === p.situation)?.nom ?? texte(p.situation);
  const recherche = emploi?.recherche ?? null;

  return (
    <div className="flex flex-col gap-4">
      {retour}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-petit text-ink-muted">Fiche client</p>
          <h1 className="titre-lueur break-words text-[24px] lg:text-[28px]">{texte(p.nom) || "Sans nom"}</h1>
          <p className="mt-1 text-petit text-ink-muted">
            {nomProjetAdmin(texte(p.projet))} · {nomDepart(texte(p.pays_depart))} → {nomDestination(texte(p.destination))} · inscrit le {dateCourte(texte(p.cree_le))}
          </p>
        </div>
        <span className="flex flex-col items-end gap-1">
          <BadgeAcces acces={f.acces} />
          <span className="text-mention text-ink-muted">{detailAcces({ acces: f.acces, essai_fin: essaiFin, abonnement_fin: abonnementFin, formule: abonnement && abonnement.en_cours === true ? texte(abonnement.formule_nom) : null }, maintenant)}</span>
        </span>
      </div>

      {illisibles.map(([nom, b]) => (
        <BlocIllisible key={nom} nom={nom} message={b.erreur} />
      ))}

      {email ? <DonnerAcces emailFixe={email} surDonne={recharger} /> : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Carte>
            <TitreCarte>Contact</TitreCarte>
            <dl>
              <Ligne
                nom="E-mail"
                valeur={
                  email ? (
                    <a href={`mailto:${email}`} className="inline-flex items-center gap-1.5 break-all text-green-700 underline">
                      <Mail aria-hidden size={14} className="shrink-0" /> {email}
                    </a>
                  ) : null
                }
              />
              <Ligne
                nom="Téléphone"
                valeur={
                  telephone ? (
                    <a href={`tel:${telephone.replace(/[^\d+]/g, "")}`} className="montant inline-flex items-center gap-1.5 text-green-700 underline">
                      <Phone aria-hidden size={14} className="shrink-0" /> {telephone}
                    </a>
                  ) : null
                }
              />
              {telephoneCompte && telephoneCompte !== telephone ? <Ligne nom="Téléphone du compte Smart" valeur={<span className="montant">{telephoneCompte}</span>} /> : null}
              <Ligne nom="Ville de départ" valeur={[texte(p.ville_depart), nomDepart(texte(p.pays_depart))].filter(Boolean).join(", ")} />
              {compte ? <Ligne nom="Compte créé le" valeur={dateCourte(compte.compte_cree_le)} /> : null}
              {compte ? <Ligne nom="Dernière connexion" valeur={compte.derniere_connexion ? `${dateHeure(compte.derniere_connexion)} (${ilYA(compte.derniere_connexion, maintenant)})` : "Jamais"} /> : null}
              {compte ? <Ligne nom="E-mail confirmé" valeur={compte.email_confirme ? "Oui" : "Pas encore"} /> : null}
            </dl>
          </Carte>

          <Carte>
            <TitreCarte>Projet</TitreCarte>
            <dl>
              <Ligne nom="Projet" valeur={nomProjetAdmin(texte(p.projet))} />
              <Ligne nom="Destination" valeur={nomDestination(texte(p.destination))} />
              <Ligne nom="Durée du séjour" valeur={nombre(p.duree_sejour) !== null ? `${nombre(p.duree_sejour)} jours` : ""} />
              <Ligne nom="Diplôme" valeur={diplome} />
              <Ligne nom="Domaine" valeur={texte(p.domaine)} />
              <Ligne nom="Expérience" valeur={nombre(p.experience_ans) !== null ? `${nombre(p.experience_ans)} an${(nombre(p.experience_ans) ?? 0) > 1 ? "s" : ""}` : ""} />
              <Ligne nom="Langues" valeur={liste<string>(p.langues).filter((l) => typeof l === "string").join(", ")} />
              <Ligne nom="Passeport" valeur={p.passeport === true ? (texte(p.passeport_expire) ? `Valide jusqu'au ${dateCourte(texte(p.passeport_expire))}` : "Oui") : "Pas encore"} />
              <Ligne nom="Situation" valeur={`${situation}${(nombre(p.enfants) ?? 0) > 0 ? `, ${nombre(p.enfants)} enfant${(nombre(p.enfants) ?? 0) > 1 ? "s" : ""}` : ""}`} />
              <Ligne nom="Capital déclaré" valeur={capital !== null && texte(p.devise) ? <span className="montant">{ecrire(capital, texte(p.devise))}</span> : ""} />
            </dl>
          </Carte>

          <Carte>
            <TitreCarte>Accès et abonnement</TitreCarte>
            <dl>
              <Ligne nom="Accès aujourd'hui" valeur={LIBELLE_ACCES[f.acces] ?? f.acces} />
              <Ligne nom="Fin de l'essai gratuit" valeur={essaiFin ? `${dateCourte(essaiFin)}${joursAvant(essaiFin, maintenant) > 0 ? ` (dans ${joursAvant(essaiFin, maintenant)} j)` : " (terminé)"}` : ""} />
              <Ligne nom="Formule" valeur={abonnement ? texte(abonnement.formule_nom) || texte(abonnement.formule_code) : "Aucun abonnement"} />
              {abonnement ? <Ligne nom="Abonnement jusqu'au" valeur={`${dateCourte(abonnementFin)}${abonnement.en_cours === true ? "" : " (terminé)"}`} /> : null}
              {abonnement && texte(abonnement.complet_le) ? (
                <Ligne nom="Formule complète jusqu'au" valeur={`${dateCourte(texte(abonnement.complet_le))}${new Date(texte(abonnement.complet_le)).getTime() > maintenant.getTime() ? "" : " (terminée)"}`} />
              ) : null}
              {typeof f.complet === "boolean" ? <Ligne nom="Emploi, CV et langues ouverts" valeur={f.complet ? "Oui" : "Non"} /> : null}
            </dl>
          </Carte>
        </div>

        {/* Sur téléphone, la relance passe en premier : c'est le geste principal de la fiche. */}
        <div className="order-first flex flex-col gap-4 lg:order-none">
          <Relance fiche={f} recharger={recharger} />

          <Carte>
            <TitreCarte droite={feuille && feuille.etapes.length > 0 ? <span className="montant shrink-0 text-petit text-ink-muted">{faites} sur {feuille.etapes.length}</span> : undefined}>Feuille de route</TitreCarte>
            {!feuille ? (
              <p className="text-petit text-ink-muted">Indisponible.</p>
            ) : !feuille.procedure ? (
              <p className="text-petit text-ink-muted">Aucun parcours publié pour ce projet et cette destination.</p>
            ) : (
              <>
                <p className="text-petit text-ink">{feuille.procedure.nom_visa}</p>
                {!feuille.procedure.depart_exact ? <p className="text-mention text-ink-muted">Parcours écrit depuis le Cameroun (pas encore de parcours propre à son pays de départ).</p> : null}
                <div className="mt-3">
                  <Progression valeur={feuille.etapes.length ? faites / feuille.etapes.length : 0} couleur={faites > 0 ? "vert" : "jaune"} libelle="Avancement dans la feuille de route" />
                </div>
                <ol className="mt-3 flex flex-col">
                  {feuille.etapes.map((e) => (
                    <li key={e.id} className="flex items-start gap-2 border-b border-line py-2 text-petit last:border-b-0">
                      {e.faite ? <Check aria-hidden size={16} className="mt-0.5 shrink-0 text-green-700" /> : <Circle aria-hidden size={16} className="mt-0.5 shrink-0 text-ink-muted" />}
                      <span className={cx("min-w-0 flex-1", e.faite ? "text-ink" : "text-ink-muted")}>
                        {e.ordre}. {e.titre}
                        <span className="sr-only">{e.faite ? " (faite)" : " (à faire)"}</span>
                      </span>
                      {e.fait_le ? <span className="montant shrink-0 text-mention text-ink-muted">{dateCourte(e.fait_le)}</span> : null}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </Carte>
        </div>
      </div>

      <Carte className="overflow-x-auto">
        <TitreCarte>Paiements</TitreCarte>
        {paiements.length === 0 ? (
          <p className="text-petit text-ink-muted">Aucun paiement pour cette personne.</p>
        ) : (
          <table className="w-full min-w-[560px] text-left text-petit">
            <thead className="text-mention text-ink-muted">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">Date</th>
                <th scope="col" className="px-3 py-2 font-medium">Formule</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Montant</th>
                <th scope="col" className="px-3 py-2 font-medium">Moyen</th>
                <th scope="col" className="px-3 py-2 font-medium">État</th>
                <th scope="col" className="py-2 pl-3 font-medium">Référence</th>
              </tr>
            </thead>
            <tbody>
              {paiements.map((x, i) => {
                // Resté « en cours » plus de 15 minutes sans nouvelle : jamais validé sur le téléphone.
                const abandonne = texte(x.statut) === "en_cours" && Date.now() - new Date(texte(x.maj_le) || texte(x.cree_le)).getTime() > 15 * 60_000;
                const statut = abandonne ? { nom: "Abandonné", ton: "jaune" as const } : (STATUTS_PAIEMENT[texte(x.statut)] ?? { nom: texte(x.statut) || "Inconnu", ton: "jaune" as const });
                return (
                  <tr key={texte(x.id) || i} className="border-t border-line">
                    <td className="montant py-2 pr-3 text-ink">{dateHeure(texte(x.cree_le))}</td>
                    <td className="px-3 py-2 text-ink">{texte(x.formule_code)}</td>
                    <td className="montant px-3 py-2 text-right text-ink">{nombre(x.montant_fcfa) !== null ? fcfa(nombre(x.montant_fcfa)) : ""}</td>
                    <td className="px-3 py-2 text-ink-muted">
                      {texte(x.operateur)}
                      {texte(x.telephone) ? <span className="montant block text-mention">{texte(x.telephone)}</span> : null}
                    </td>
                    <td className="px-3 py-2">
                      <Etiquette ton={statut.ton}>{statut.nom}</Etiquette>
                    </td>
                    <td className="montant max-w-[160px] truncate py-2 pl-3 text-mention text-ink-muted">{texte(x.transaction_id)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Carte>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Carte>
          <TitreCarte>Emploi et CV</TitreCarte>
          {!emploi ? (
            <p className="text-petit text-ink-muted">Indisponible.</p>
          ) : (
            <>
              <dl>
                <Ligne nom="Métier cherché" valeur={recherche ? texte(recherche.metier) : ""} />
                <Ligne nom="Alertes d'offres" valeur={recherche ? (recherche.alertes === true ? "Activées" : "Coupées") : "Recherche pas encore réglée"} />
                <Ligne nom="Téléphones abonnés aux notifications" valeur={entier(emploi.notifications)} />
                <Ligne nom="Candidatures suivies" valeur={entier(emploi.candidatures)} />
                <Ligne nom="CV" valeur={cv ? (cv.rempli ? `Rempli${cv.maj_le ? `, modifié le ${dateCourte(cv.maj_le)}` : ""}` : "Commencé, encore vide") : "Pas commencé"} />
              </dl>
              {emploi.dernieres.length > 0 ? (
                <ul className="mt-2 flex flex-col">
                  {emploi.dernieres.map((c, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-3 border-t border-line py-2 text-petit">
                      <span className="min-w-0 truncate text-ink">
                        {c.titre}
                        {c.employeur ? <span className="text-ink-muted"> · {c.employeur}</span> : null}
                      </span>
                      <span className="shrink-0 text-mention text-ink-muted">{STATUTS_CANDIDATURE[c.statut] ?? c.statut}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </Carte>

        <Carte>
          <TitreCarte>Langues</TitreCarte>
          {!langues ? (
            <p className="text-petit text-ink-muted">Indisponible.</p>
          ) : langues.total === 0 ? (
            <p className="text-petit text-ink-muted">Aucun entraînement ni examen blanc pour l&apos;instant.</p>
          ) : (
            <>
              <p className="text-petit text-ink">
                {entier(langues.total)} passage{langues.total > 1 ? "s" : ""} au total. Les derniers :
              </p>
              <ul className="mt-2 flex flex-col">
                {langues.derniers.map((l, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 border-t border-line py-2 text-petit">
                    <span className="min-w-0 truncate text-ink">
                      {MODES_LANGUE[l.mode] ?? l.mode} · {l.examen} <span className="text-ink-muted">({l.epreuve}, {l.questions} questions)</span>
                    </span>
                    <span className="montant shrink-0 text-mention text-ink-muted">{l.termine_le ? `terminé le ${dateCourte(l.termine_le)}` : `commencé le ${dateCourte(l.commence_le)}`}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Carte>
      </div>
    </div>
  );
}

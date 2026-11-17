"use client";

// Vue d'ensemble : inscrits, essais, abonnés, revenus du mois, répartition et activité.
// Chaque bloc est lu à part par la base : si une table a changé, seul son bloc affiche un message.

import Link from "next/link";
import { Banknote, Briefcase, Clock, CreditCard, FileText, Languages, ListChecks, MessageCircle, PhoneOff, RefreshCw, UserPlus, Users } from "lucide-react";
import { Bouton, Carte, TitreCarte } from "@/components/ui/base";
import { dateCourte, dateHeure, enErreur, entier, fcfa, nomDepart, nomProjetAdmin, type Vue } from "@/lib/travel/admin";
import { lireVue } from "@/lib/travel/admin-base";
import { Attente, BarresJours, BlocIllisible, Chiffre, Refus, Repartition, TitrePage, useChargement } from "./briques";

const pluriel = (n: number, un: string, plusieurs: string) => `${entier(n)} ${n > 1 ? plusieurs : un}`;

function Tuiles({ v }: { v: Vue }) {
  const { inscrits, acces, revenus } = v;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {enErreur(inscrits) || !inscrits ? null : (
        <Chiffre
          titre="Inscrits"
          Icone={Users}
          valeur={entier(inscrits.total)}
          detail={`${inscrits.aujourdhui > 0 ? `+${entier(inscrits.aujourdhui)} aujourd'hui · ` : ""}${pluriel(inscrits.sept_jours, "nouveau", "nouveaux")} en 7 jours${typeof inscrits.questionnaire === "number" ? ` · ${entier(inscrits.questionnaire)} avec questionnaire` : ""}`}
        />
      )}
      {enErreur(acces) || !acces ? null : (
        <Chiffre
          titre="Essais en cours"
          Icone={Clock}
          valeur={entier(acces.essai)}
          detail={acces.essais_fin_proche > 0 ? `${pluriel(acces.essais_fin_proche, "se termine", "se terminent")} dans les 2 jours` : `${pluriel(acces.expire, "essai terminé", "essais terminés")} sans abonnement`}
        />
      )}
      {enErreur(acces) || !acces ? null : <Chiffre titre="Abonnés" Icone={CreditCard} valeur={entier(acces.actif)} detail={inscritsPart(v)} />}
      {enErreur(revenus) || !revenus ? null : (
        <Chiffre
          titre="Revenus du mois"
          Icone={Banknote}
          valeur={entier(revenus.mois_fcfa)}
          unite="FCFA"
          detail={`${pluriel(revenus.mois_nombre, "paiement réussi", "paiements réussis")} · mois dernier : ${fcfa(revenus.mois_avant_fcfa)}`}
        />
      )}
    </div>
  );
}

function inscritsPart(v: Vue): string {
  if (enErreur(v.inscrits) || !v.inscrits || enErreur(v.acces) || !v.acces || v.inscrits.total === 0) return "";
  return `${Math.round((v.acces.actif / v.inscrits.total) * 100)} % des inscrits`;
}

export function VueEnsemble() {
  const { donnees: v, erreur, enCours, recharger } = useChargement(lireVue, "vue");

  if (!v && enCours) {
    return (
      <div className="flex flex-col gap-4">
        <TitrePage sur="Administration" titre="Vue d'ensemble" />
        <Attente lignes={4} />
      </div>
    );
  }
  if (!v) {
    return (
      <div className="flex flex-col gap-4">
        <TitrePage sur="Administration" titre="Vue d'ensemble" />
        <Refus message={erreur ?? "Les chiffres n'ont pas pu être lus."} reessayer={recharger} />
      </div>
    );
  }

  const { inscrits, par_jour, acces, abonnes, revenus, repartition, etapes, candidatures, cv, langues, offres, relances } = v;
  const blocs: [string, unknown][] = [
    ["Inscrits", inscrits],
    ["Inscriptions par jour", par_jour],
    ["Accès", acces],
    ["Abonnés par formule", abonnes],
    ["Revenus", revenus],
    ["Répartition", repartition],
    ["Étapes validées", etapes],
    ["Candidatures", candidatures],
    ["CV", cv],
    ["Examens de langue", langues],
    ["Offres d'emploi", offres],
    ["Relances", relances],
  ];
  const illisibles = blocs.filter(([, b]) => enErreur(b as { erreur: string })) as [string, { erreur: string }][];

  return (
    <div className="flex flex-col gap-4">
      <TitrePage
        sur="Administration"
        titre="Vue d'ensemble"
        droite={
          <Bouton variante="secondaire" className="min-h-[44px]" onClick={recharger} disabled={enCours}>
            <RefreshCw aria-hidden size={16} className={enCours ? "animate-spin" : undefined} /> Actualiser
          </Bouton>
        }
      />
      {erreur && <Refus message={erreur} reessayer={recharger} />}
      {illisibles.map(([nom, b]) => (
        <BlocIllisible key={nom} nom={nom} message={b.erreur} />
      ))}

      <Tuiles v={v} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Carte className="lg:col-span-2">
          <TitreCarte>Inscriptions par jour, 30 derniers jours</TitreCarte>
          {enErreur(par_jour) || !par_jour ? <p className="text-petit text-ink-muted">Chiffres indisponibles.</p> : <BarresJours donnees={par_jour} unite={["inscrit", "inscrits"]} />}
        </Carte>

        <Carte>
          <TitreCarte>Abonnés par formule</TitreCarte>
          {enErreur(abonnes) || !abonnes ? (
            <p className="text-petit text-ink-muted">Chiffres indisponibles.</p>
          ) : abonnes.length === 0 ? (
            <p className="text-petit text-ink-muted">Aucune formule en base.</p>
          ) : (
            <ul className="flex flex-col">
              {abonnes.map((f) => (
                <li key={f.code} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
                  <span className="min-w-0 truncate text-[15px] text-ink">{f.nom ?? f.code}</span>
                  <span className="montant shrink-0 font-titre text-[18px] font-semibold text-ink">{entier(f.n)}</span>
                </li>
              ))}
            </ul>
          )}
          {!enErreur(revenus) && revenus ? (
            <p className="mt-3 text-mention text-ink-muted">
              Depuis le début : {fcfa(revenus.total_fcfa)} en {pluriel(revenus.total_nombre, "paiement réussi", "paiements réussis")}.
              {revenus.mois_echecs > 0 || revenus.mois_en_cours > 0 ? ` Ce mois : ${pluriel(revenus.mois_echecs, "paiement échoué", "paiements échoués")}, ${entier(revenus.mois_en_cours)} en attente.` : ""}
            </p>
          ) : null}
          <Link href="/admin/reglages" className="mt-2 inline-flex min-h-[40px] items-center text-petit font-medium text-green-700 underline">
            Régler les formules
          </Link>
        </Carte>
      </div>

      {!enErreur(repartition) && repartition ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Carte>
            <TitreCarte>Par destination</TitreCarte>
            <Repartition vide="Aucun inscrit pour l'instant." lignes={repartition.destinations.map((d) => ({ nom: d.nom ?? d.code, n: d.n }))} />
          </Carte>
          <Carte>
            <TitreCarte>Par projet</TitreCarte>
            <Repartition vide="Aucun inscrit pour l'instant." lignes={repartition.projets.map((p) => ({ nom: nomProjetAdmin(p.code), n: p.n }))} />
          </Carte>
          <Carte className="sm:col-span-2 lg:col-span-1">
            <TitreCarte>Par pays de départ</TitreCarte>
            <Repartition vide="Aucun inscrit pour l'instant." lignes={repartition.departs.map((p) => ({ nom: nomDepart(p.code), n: p.n }))} />
          </Carte>
        </div>
      ) : null}

      <div>
        <h2 className="mb-3 text-[16px] text-ink">Activité</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {!enErreur(etapes) && etapes ? (
            <Chiffre titre="Étapes validées" Icone={ListChecks} valeur={entier(etapes.total)} detail={`${entier(etapes.sept_jours)} en 7 jours · ${pluriel(etapes.personnes, "personne", "personnes")}`} />
          ) : null}
          {!enErreur(candidatures) && candidatures ? (
            <Chiffre titre="Candidatures" Icone={Briefcase} valeur={entier(candidatures.total)} detail={`${entier(candidatures.sept_jours)} en 7 jours · ${pluriel(candidatures.personnes, "personne", "personnes")}`} />
          ) : null}
          {!enErreur(cv) && cv ? <Chiffre titre="CV remplis" Icone={FileText} valeur={entier(cv.remplis)} detail={cv.total > cv.remplis ? `${entier(cv.total - cv.remplis)} commencés, encore vides` : undefined} /> : null}
          {!enErreur(langues) && langues ? (
            <Chiffre
              titre="Examens de langue"
              Icone={Languages}
              valeur={entier(langues.total)}
              detail={`passages en tout · ${pluriel(langues.examens_blancs_termines, "examen blanc terminé", "examens blancs terminés")} · ${entier(langues.entrainements)} entraînements · ${entier(langues.revisions)} révisions`}
            />
          ) : null}
          {!enErreur(offres) && offres ? (
            <Chiffre
              titre="Offres d'emploi"
              Icone={UserPlus}
              valeur={entier(offres.total)}
              detail={
                offres.total === 0
                  ? "Aucune offre collectée pour l'instant"
                  : `collectées · ${entier(offres.actives)} en ligne · ${entier(offres.sept_jours)} nouvelles en 7 jours${offres.derniere_collecte ? ` · dernière collecte le ${dateCourte(offres.derniere_collecte)}` : ""}`
              }
            />
          ) : null}
          {!enErreur(relances) && relances ? <Chiffre titre="Relances WhatsApp" Icone={MessageCircle} valeur={entier(relances.sept_jours)} detail={`en 7 jours · ${entier(relances.total)} depuis le début`} /> : null}
          {!enErreur(inscrits) && inscrits ? (
            <Link href="/admin/clients?sans=1" className="block h-full rounded-carte focus-visible:outline-offset-4">
              <Chiffre titre="Sans téléphone" Icone={PhoneOff} valeur={entier(inscrits.sans_telephone)} detail="Voir ces personnes" />
            </Link>
          ) : null}
        </div>
      </div>

      {!enErreur(offres) && offres && offres.par_destination.length > 0 ? (
        <Carte>
          <TitreCarte>Offres en ligne par destination</TitreCarte>
          <Repartition vide="Aucune offre en ligne." lignes={offres.par_destination.map((d) => ({ nom: d.nom ?? d.code, n: d.n }))} />
        </Carte>
      ) : null}

      {v.calcule_le ? <p className="text-mention text-ink-muted">Chiffres calculés le {dateHeure(v.calcule_le)}. Un inscrit est une personne qui a rempli son questionnaire.</p> : null}
    </div>
  );
}

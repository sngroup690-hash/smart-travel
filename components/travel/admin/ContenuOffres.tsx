"use client";

// Contenu : les offres d'emploi collectées (tv_offres). Une offre retirée ici disparaît de l'espace emploi
// et ne revient pas à la collecte suivante ; on peut la remettre.

import { useState } from "react";
import { ExternalLink, Trash2, Undo2 } from "lucide-react";
import { Bouton, Carte, cx } from "@/components/ui/base";
import { dateCourte, entier, messageAdmin, nomDestination, texte, type Contenu } from "@/lib/travel/admin";
import { lireOffres, retirerOffre } from "@/lib/travel/admin-base";
import { Attente, Choix, Etiquette, Message, Pages, Recherche, Refus, useChargement } from "./briques";

const PAR_PAGE = 50;

export function ListeOffres({ contenu }: { contenu: Contenu | null }) {
  const [filtres, setFiltres] = useState({ recherche: "", destination: "", etat: "" });
  const [decalage, setDecalage] = useState(0);
  const [enCoursId, setEnCoursId] = useState<string | null>(null);
  const [avis, setAvis] = useState<{ ton: "bon" | "refus"; texte: string } | null>(null);
  const { donnees, erreur, enCours, recharger } = useChargement(() => lireOffres(filtres, PAR_PAGE, decalage), JSON.stringify([filtres, decalage]));

  function changer(morceau: Partial<typeof filtres>) {
    setDecalage(0);
    setFiltres((f) => ({ ...f, ...morceau }));
  }

  async function basculer(id: string, titre: string, retirer: boolean) {
    setEnCoursId(id);
    setAvis(null);
    try {
      await retirerOffre(id, retirer);
      setAvis({ ton: "bon", texte: retirer ? `« ${titre} » est retirée : plus personne ne la voit, et la collecte ne la remettra pas.` : `« ${titre} » est de nouveau en ligne.` });
      recharger();
    } catch (e) {
      setAvis({ ton: "refus", texte: messageAdmin(e) });
    } finally {
      setEnCoursId(null);
    }
  }

  const lignes = donnees?.lignes ?? [];
  const compte = donnees?.compte;
  const destinations = contenu?.destinations ?? [];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-petit text-ink-muted">
        {compte ? `${entier(compte.total)} offre${compte.total > 1 ? "s" : ""} collectée${compte.total > 1 ? "s" : ""}, ${entier(compte.actives)} en ligne, ${entier(compte.retirees)} retirée${compte.retirees > 1 ? "s" : ""} à la main. ` : ""}
        Les offres viennent de sources publiques, avec le lien vers l&apos;annonce d&apos;origine. Retirez ici une offre douteuse ou hors sujet.
      </p>
      <Carte className="flex flex-col gap-3">
        <Recherche nom="Chercher une offre" exemple="Titre, employeur, lieu ou source" valeur={filtres.recherche} changer={(v) => changer({ recherche: v })} />
        <div className="grid grid-cols-2 gap-3 lg:max-w-[520px]">
          <Choix nom="Destination" valeur={filtres.destination} changer={(v) => changer({ destination: v })} options={[{ valeur: "", nom: "Toutes" }, ...destinations.map((d) => ({ valeur: d.code, nom: d.nom }))]} />
          <Choix
            nom="État"
            valeur={filtres.etat}
            changer={(v) => changer({ etat: v })}
            options={[
              { valeur: "", nom: "Toutes" },
              { valeur: "active", nom: "En ligne" },
              { valeur: "retiree", nom: "Retirées à la main" },
              { valeur: "inactive", nom: "Disparues de leur source" },
            ]}
          />
        </div>
      </Carte>

      {avis && <Message ton={avis.ton}>{avis.texte}</Message>}
      {erreur && <Refus message={erreur} reessayer={recharger} />}
      {!donnees && enCours ? <Attente lignes={3} /> : null}

      {donnees && lignes.length === 0 ? (
        <Carte>
          <p className="text-[15px] text-ink">{compte && compte.total === 0 ? "Aucune offre collectée pour l'instant." : "Aucune offre ne correspond à ces filtres."}</p>
          {compte && compte.total === 0 ? <p className="mt-1 text-petit text-ink-muted">La collecte est faite par le relais, selon les métiers cherchés par les inscrits. Les offres apparaîtront ici dès la première collecte.</p> : null}
        </Carte>
      ) : null}

      {lignes.length > 0 ? (
        <ul className={cx("flex flex-col gap-3", enCours && "opacity-60")}>
          {lignes.map((o) => {
            const id = texte(o.id);
            const retiree = o.retiree === true;
            const active = o.active === true;
            const titre = texte(o.titre);
            return (
              <li key={id}>
                <Carte className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Etiquette ton={retiree ? "rouge" : active ? "vert" : "neutre"}>{retiree ? "Retirée" : active ? "En ligne" : "Disparue de sa source"}</Etiquette>
                      {texte(o.genre) === "formation" ? <Etiquette ton="jaune">Formation</Etiquette> : null}
                      {o.visa === true ? <Etiquette ton="neutre">Recrute à l&apos;étranger</Etiquette> : null}
                    </div>
                    <p className="mt-1 break-words text-[15px] font-semibold text-ink">{titre}</p>
                    <p className="text-petit text-ink-muted">{[texte(o.employeur), texte(o.lieu), nomDestination(texte(o.destination))].filter(Boolean).join(" · ")}</p>
                    {texte(o.resume) ? <p className="mt-1 line-clamp-2 text-mention text-ink-muted">{texte(o.resume)}</p> : null}
                    <p className="montant mt-1 text-mention text-ink-muted">
                      Source : {texte(o.source)} · collectée le {dateCourte(texte(o.cree_le))}
                      {texte(o.vue_le) ? ` · revue le ${dateCourte(texte(o.vue_le))}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {/^https:\/\//.test(texte(o.url)) ? (
                      <a href={texte(o.url)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-champ border border-line bg-white px-3 text-petit font-semibold text-ink hover:border-green-600">
                        <ExternalLink aria-hidden size={16} /> Voir l&apos;annonce
                      </a>
                    ) : null}
                    {retiree ? (
                      <Bouton variante="secondaire" className="min-h-[44px] px-3 text-petit" disabled={enCoursId === id} onClick={() => basculer(id, titre, false)}>
                        <Undo2 aria-hidden size={16} /> Remettre
                      </Bouton>
                    ) : (
                      <Bouton variante="secondaire" className="min-h-[44px] px-3 text-petit" disabled={enCoursId === id} onClick={() => basculer(id, titre, true)}>
                        <Trash2 aria-hidden size={16} /> Retirer
                      </Bouton>
                    )}
                  </div>
                </Carte>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Pages total={donnees?.total ?? 0} limite={PAR_PAGE} decalage={decalage} changer={setDecalage} />
    </div>
  );
}

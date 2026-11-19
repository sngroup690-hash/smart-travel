"use client";

// Le design du CV : les modèles de Smart Design branchés sur Smart TRAVEL (demande de Frank, 19/11/2026).
// La personne remplit son CV une fois ; 5 versions lui sont proposées d'après son métier et le pays visé, avec ses
// propres informations et sa photo. Elle touche celle qui lui plaît, ou parcourt les 240 modèles.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, FileDown, ImagePlus, LayoutTemplate } from "lucide-react";
import { cx } from "@/components/ui/base";
import { A4, ajuster, COULEURS_CV, CSS_CV_TRAVEL, htmlModele, NB_MODELES, POLICES_CV, propositions, STYLE_SANS_PHOTO, STYLES_CV, type ModeleCv } from "@/lib/travel/cv-modeles";
import { normeDe, type Cv } from "@/lib/travel/cv";

/** Les polices et les styles des modèles, à mettre une fois dans la page. */
export function StylesCv() {
  return <style dangerouslySetInnerHTML={{ __html: CSS_CV_TRAVEL }} />;
}

const meme = (a: ModeleCv | null, b: ModeleCv | null) => Boolean(a && b && a.style === b.style && a.couleur === b.couleur && a.police === b.police);

/** Le CV dans un modèle, réduit à la largeur disponible (la page A4 garde sa vraie taille dedans). */
export function ApercuCv({ cv, modele, naissance, className, impression }: { cv: Cv; modele: ModeleCv; naissance: boolean; className?: string; impression?: boolean }) {
  const cadre = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);
  const html = htmlModele(cv, modele, naissance);

  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => setEchelle(el.clientWidth / A4.l);
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    let vivant = true;
    const el = page.current;
    if (!el) return;
    ajuster(el);
    // une fois les polices arrivées, les textes se remesurent
    void document.fonts?.ready.then(() => vivant && ajuster(el));
    return () => {
      vivant = false;
    };
  }, [html]);

  return (
    <div ref={cadre} data-pas-traduire className={cx("cadre-cv relative w-full overflow-hidden bg-white", className)} style={{ height: echelle ? A4.h * echelle : undefined, aspectRatio: echelle ? undefined : `${A4.l} / ${A4.h}` }}>
      <div
        ref={page}
        className={impression ? "page-cv" : undefined}
        style={{ width: A4.l, height: A4.h, transform: `scale(${echelle || 0.0001})`, transformOrigin: "top left" }}
        dangerouslySetInnerHTML={{ __html: html }}
        aria-hidden={impression ? undefined : true}
      />
    </div>
  );
}

export function ChoixDesign({ cv, destination, domaine, nomPays, choisir, ajouterPhoto }: { cv: Cv; destination: string | null; domaine: string | null; nomPays: string; choisir: (m: ModeleCv | null) => void; ajouterPhoto: (f: File) => void }) {
  const norme = normeDe(destination);
  const cinq = propositions(domaine, norme.photo);
  const [galerie, setGalerie] = useState(false);
  const courant: ModeleCv = cv.modele ?? cinq[0];
  const prenom = cv.identite.prenom.trim();

  return (
    <section className="carte flex flex-col gap-3 rounded-carte p-4" aria-labelledby="titre-design">
      <StylesCv />
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <LayoutTemplate aria-hidden size={20} />
        </span>
        <div className="min-w-0">
          <h2 id="titre-design" className="text-[17px] font-semibold text-ink">
            {prenom ? (
              <>
                <span data-pas-traduire>{prenom}</span>
                {", choisissez le design de votre CV"}
              </>
            ) : (
              "Choisissez le design de votre CV"
            )}
          </h2>
          <p className="text-petit text-ink-muted">
            5 versions préparées avec vos informations{domaine && domaine !== "Autre" ? `, pour un métier de « ${domaine} »` : ""} et pour votre pays d&apos;arrivée ({nomPays}). Touchez celle qui vous plaît.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-champ border border-line bg-white px-3 text-petit font-medium text-ink hover:border-green-600">
          <ImagePlus aria-hidden size={16} className="text-green-700" /> {cv.photo ? "Changer ma photo" : "Ajouter ma photo"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) ajouterPhoto(f);
            }}
          />
        </label>
        <span className="text-mention text-ink-muted">
          {norme.photo ? "Photo de face, sur fond neutre : elle se place toute seule dans le modèle." : `Pays d'arrivée (${nomPays}) : les recruteurs y préfèrent un CV sans photo, la 1re version n'en a pas.`}
        </span>
      </div>

      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
        {cinq.map((m, n) => {
          const choisi = meme(cv.modele, m);
          return (
            <li key={n} className="w-[150px] shrink-0 snap-start sm:w-auto">
              <button type="button" onClick={() => choisir({ style: m.style, couleur: m.couleur, police: m.police })} aria-pressed={choisi} className="flex w-full flex-col gap-1.5 text-left">
                <span className={cx("relative block overflow-hidden rounded-[8px] border-2 shadow-carte transition-colors", choisi ? "border-[#FFD400]" : "border-transparent")}>
                  <ApercuCv cv={cv} modele={m} naissance={norme.naissance} />
                  {choisi ? (
                    <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-[#FFD400] px-2 py-0.5 text-mention font-bold text-[#011A14]">
                      <Check aria-hidden size={12} /> Choisi
                    </span>
                  ) : null}
                </span>
                <span className="text-mention font-semibold text-ink">{STYLES_CV[m.style]}</span>
                <span className="text-mention text-ink-muted">{m.raison}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setGalerie((g) => !g)} aria-expanded={galerie} className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-champ border border-line bg-white px-3 text-petit font-semibold text-ink hover:border-green-600">
          <LayoutTemplate aria-hidden size={16} /> {galerie ? "Fermer les modèles" : `Voir les ${NB_MODELES} modèles`}
        </button>
        <Link href="/cv" className="bouton-vert inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-champ px-3 text-petit font-semibold">
          <FileDown aria-hidden size={16} /> Télécharger mon CV
        </Link>
      </div>

      {galerie ? (
        <div className="flex flex-col gap-3 border-t border-line pt-3">
          <p className="text-petit font-semibold text-ink">Mise en page</p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {STYLES_CV.map((nom, style) => {
              const m = { ...courant, style };
              const choisi = meme(cv.modele, m);
              return (
                <li key={nom}>
                  <button type="button" onClick={() => choisir(m)} aria-pressed={choisi} className="flex w-full flex-col gap-1 text-left">
                    <span className={cx("block overflow-hidden rounded-[6px] border-2", choisi ? "border-[#FFD400]" : "border-line")}>
                      <ApercuCv cv={cv} modele={m} naissance={norme.naissance} />
                    </span>
                    <span className="truncate text-mention text-ink">
                      {nom}
                      {style === STYLE_SANS_PHOTO ? " (sans photo)" : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="text-petit font-semibold text-ink">Couleur</p>
          <div className="flex flex-wrap gap-2">
            {COULEURS_CV.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => choisir({ ...courant, couleur: c.id })}
                aria-label={c.nom}
                aria-pressed={cv.modele?.couleur === c.id}
                title={c.nom}
                className={cx("h-10 w-10 rounded-full border-2", cv.modele?.couleur === c.id ? "border-[#FFD400] ring-2 ring-[#FFD400]/40" : "border-white/40")}
                style={{ background: c.acc }}
              />
            ))}
          </div>

          <p className="text-petit font-semibold text-ink">Écriture</p>
          <div className="flex gap-2">
            {POLICES_CV.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => choisir({ ...courant, police: p.id })}
                aria-pressed={cv.modele?.police === p.id}
                className={cx("inline-flex min-h-[44px] flex-1 items-center justify-center rounded-champ border px-3 text-petit font-semibold", cv.modele?.police === p.id ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted")}
                style={{ fontFamily: p.id === "montserrat" ? "SDMont, sans-serif" : "SDJakarta, sans-serif" }}
              >
                {p.nom}
              </button>
            ))}
          </div>

          <button type="button" onClick={() => choisir(null)} aria-pressed={!cv.modele} className={cx("inline-flex min-h-[44px] items-center justify-center rounded-champ border px-3 text-petit font-medium", !cv.modele ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted")}>
            Version simple, sans design (une colonne, plusieurs pages possibles)
          </button>
        </div>
      ) : null}
    </section>
  );
}

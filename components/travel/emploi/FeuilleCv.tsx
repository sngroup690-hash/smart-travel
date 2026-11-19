"use client";

// Le CV tel qu'il sera envoyé : une feuille A4 blanche, une seule colonne, du vrai texte (lisible par les logiciels de tri).
// « Télécharger en PDF » ouvre l'impression du téléphone ou de l'ordinateur : on y choisit « Enregistrer au format PDF ».

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileDown } from "lucide-react";
import { moisCourt, normeDe, relireCv, TITRES, type Cv } from "@/lib/travel/cv";
import { lireCv } from "@/lib/travel/emploi";
import { useSession } from "../Session";
import { ApercuCv, StylesCv } from "./DesignCv";

const NOIR = "#111827";
const GRIS = "#4b5563";

function Titre({ children }: { children: React.ReactNode }) {
  return <h2 style={{ margin: "14px 0 6px", paddingBottom: 3, borderBottom: `1px solid ${NOIR}`, fontSize: "11.5pt", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: NOIR }}>{children}</h2>;
}

export function PageCv() {
  const s = useSession();
  const [cv, setCv] = useState<Cv | null>(null);
  const [etat, setEtat] = useState<"en-cours" | "" | "vide" | "erreur">("en-cours");
  const [aujourdhui, setAujourdhui] = useState<Date | null>(null);
  // Le design choisi (modèles de Smart Design) ou la version simple, une colonne.
  const [simple, setSimple] = useState(false);

  useEffect(() => setAujourdhui(new Date()), []);

  useEffect(() => {
    if (!s.compteVerifie) return;
    if (!s.userId) {
      setEtat("vide");
      return;
    }
    let vivant = true;
    lireCv()
      .then((lu) => {
        if (!vivant) return;
        setCv(lu);
        setEtat(lu ? "" : "vide");
      })
      .catch(() => vivant && setEtat("erreur"));
    return () => {
      vivant = false;
    };
  }, [s.compteVerifie, s.userId]);

  const design = cv?.modele && !simple ? cv.modele : null;
  const norme = normeDe(s.reponses.destination);
  const bloquants = cv && aujourdhui ? relireCv(cv, s.reponses.destination, aujourdhui).filter((r) => r.niveau === "bloquant") : [];

  return (
    <div className="min-h-dvh">
      {design ? <StylesCv /> : null}
      <style>{design ? `
        @page { size: A4; margin: 0; }
        @media print {
          html, body { background: #ffffff !important; height: 297mm; overflow: hidden; }
          .hors-impression { display: none !important; }
          .feuille-design { max-width: none !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }
          .feuille-design .cadre-cv { height: auto !important; aspect-ratio: auto !important; overflow: visible !important; }
          .feuille-design .page-cv { transform: none !important; zoom: 0.635; }
        }
      ` : `
        @page { size: A4; margin: 14mm 15mm; }
        @media print {
          html, body { background: #ffffff !important; }
          .hors-impression { display: none !important; }
          .feuille-cv { box-shadow: none !important; margin: 0 !important; padding: 0 !important; max-width: none !important; border-radius: 0 !important; }
        }
      `}</style>

      <div className="hors-impression mx-auto flex w-full max-w-[820px] flex-col gap-3 px-4 pb-4 pt-5">
        <Link href="/emploi/cv" className="inline-flex min-h-[44px] items-center gap-1 self-start text-petit font-medium text-green-700">
          <ArrowLeft aria-hidden size={16} /> Modifier mon CV
        </Link>
        {etat === "en-cours" ? <div className="h-40 animate-pulse rounded-carte bg-line" aria-busy /> : null}
        {etat === "erreur" ? <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">Pas de connexion pour l&apos;instant. Réessayez dans un moment.</p> : null}
        {etat === "vide" ? <p className="rounded-champ border border-line p-4 text-petit text-ink-muted">Votre CV est encore vide. Commencez par le remplir : il apparaîtra ici, prêt à télécharger.</p> : null}
        {cv ? (
          <>
            {bloquants.length ? (
              <p className="rounded-champ border border-line bg-white p-3 text-petit text-ink-muted">
                <span className="font-semibold text-ink">
                  {bloquants.length} point{bloquants.length > 1 ? "s" : ""} à compléter avant d&apos;envoyer ce CV :
                </span>{" "}
                {bloquants.map((b) => b.texte).join(" ")}
              </p>
            ) : null}
            {cv.modele ? (
              <div className="flex gap-2">
                {([[false, "Mon design"], [true, "Version simple"]] as const).map(([v, nom]) => (
                  <button key={nom} type="button" onClick={() => setSimple(v)} aria-pressed={simple === v} className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-champ border px-3 text-petit font-semibold ${simple === v ? "border-green-600 bg-green-100 text-ink" : "border-line text-ink-muted"}`}>
                    {nom}
                  </button>
                ))}
              </div>
            ) : (
              <Link href="/emploi/cv" className="text-petit font-medium text-green-700 underline">Choisir un design parmi les modèles</Link>
            )}
            {design && !norme.photo && cv.photo && design.style !== 6 ? (
              <p className="text-mention text-ink-muted">Dans ce pays, les recruteurs préfèrent un CV sans photo. Pour l&apos;envoyer, la mise en page « Classique » (sans photo) est conseillée.</p>
            ) : null}
            {!design && cv.modele ? <p className="text-mention text-ink-muted">Version simple : une colonne, lue sans faute par les logiciels de tri des grandes entreprises.</p> : null}
            <button type="button" onClick={() => window.print()} className="bouton-vert inline-flex min-h-[48px] items-center justify-center gap-2 rounded-champ px-4 text-[15px] font-semibold">
              <FileDown aria-hidden size={18} /> Télécharger en PDF
            </button>
            <p className="text-mention text-ink-muted">Dans la fenêtre qui s&apos;ouvre, choisissez « Enregistrer au format PDF » (ou « Imprimer en PDF »), format A4. Nommez le fichier avec votre prénom, votre nom et le poste.</p>
          </>
        ) : null}
      </div>

      {cv && design ? (
        <div className="feuille-design mx-auto mb-10 w-full max-w-[794px] px-4 sm:px-0">
          <div className="overflow-hidden rounded-[6px] shadow-carte">
            <ApercuCv cv={cv} modele={design} naissance={norme.naissance} impression />
          </div>
        </div>
      ) : cv ? (
        <FeuilleCv cv={cv} destination={s.reponses.destination} aujourdhui={aujourdhui} />
      ) : null}
    </div>
  );
}

/** La feuille seule. Couleurs écrites en dur : un CV s'imprime en noir sur blanc, quelle que soit la charte de l'application. */
export function FeuilleCv({ cv, destination, aujourdhui }: { cv: Cv; destination: string | null; aujourdhui: Date | null }) {
  const norme = normeDe(destination);
  const t = TITRES[cv.langueCv];
  const i = cv.identite;
  const contact = [i.telephone, i.email, [i.ville, i.pays].filter(Boolean).join(", "), i.lien.replace(/^https?:\/\/(www\.)?/, "")].filter(Boolean);
  const naissance = norme.naissance && i.naissance ? `${i.naissance.slice(8, 10)}.${i.naissance.slice(5, 7)}.${i.naissance.slice(0, 4)}` : "";
  const periode = (debut: string, fin: string, enCours?: boolean) => [moisCourt(debut), enCours ? t.aujourdhui : moisCourt(fin)].filter(Boolean).join(" – ");
  const ligne = { margin: "0 0 2px", fontSize: "10.5pt", lineHeight: 1.45, color: NOIR } as const;

  return (
    <article
      className="feuille-cv mx-auto mb-10 w-full max-w-[794px] rounded-[6px] px-[7%] py-[6%] shadow-carte"
      style={{ background: "#ffffff", color: NOIR, fontFamily: "Arial, Helvetica, sans-serif" }}
      lang={cv.langueCv}
    >
      <header style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: "20pt", fontWeight: 700, lineHeight: 1.15, color: NOIR }}>{[i.prenom, i.nom].filter(Boolean).join(" ") || "Prénom Nom"}</h1>
          {i.titre ? <p style={{ margin: "4px 0 6px", fontSize: "12pt", fontWeight: 600, color: NOIR }}>{i.titre}</p> : null}
          <p style={{ margin: 0, fontSize: "10pt", lineHeight: 1.5, color: GRIS, overflowWrap: "anywhere" }}>{contact.join("  |  ")}</p>
          {naissance || (norme.naissance && i.nationalite) ? (
            <p style={{ margin: "2px 0 0", fontSize: "10pt", lineHeight: 1.5, color: GRIS }}>{[naissance ? `${t.ne} : ${naissance}` : "", norme.naissance && i.nationalite ? `${t.nationalite} : ${i.nationalite}` : ""].filter(Boolean).join("  |  ")}</p>
          ) : null}
        </div>
        {norme.photo && cv.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cv.photo} alt="" width={96} height={120} style={{ width: 96, height: 120, objectFit: "cover", borderRadius: 2, flexShrink: 0 }} />
        ) : null}
      </header>

      {cv.resume ? (
        <section>
          <Titre>{t.profil}</Titre>
          <p style={ligne}>{cv.resume}</p>
        </section>
      ) : null}

      {cv.experiences.length ? (
        <section>
          <Titre>{t.experiences}</Titre>
          {cv.experiences.map((e, n) => (
            <div key={n} style={{ marginBottom: 9, breakInside: "avoid" }}>
              <p style={{ ...ligne, display: "flex", justifyContent: "space-between", gap: 12, fontWeight: 700 }}>
                <span>{e.poste}</span>
                <span style={{ flexShrink: 0, fontWeight: 400, color: GRIS }}>{periode(e.debut, e.fin, e.enCours)}</span>
              </p>
              <p style={{ ...ligne, color: GRIS }}>{[e.employeur, e.lieu].filter(Boolean).join(", ")}</p>
              {e.taches.length ? (
                <ul style={{ margin: "3px 0 0", paddingLeft: 16, listStyle: "disc" }}>
                  {e.taches.map((tache) => (
                    <li key={tache} style={ligne}>
                      {tache}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}

      {cv.formations.length ? (
        <section>
          <Titre>{t.formations}</Titre>
          {cv.formations.map((f, n) => (
            <div key={n} style={{ marginBottom: 7, breakInside: "avoid" }}>
              <p style={{ ...ligne, display: "flex", justifyContent: "space-between", gap: 12, fontWeight: 700 }}>
                <span>{f.diplome}</span>
                <span style={{ flexShrink: 0, fontWeight: 400, color: GRIS }}>{periode(f.debut, f.fin)}</span>
              </p>
              <p style={{ ...ligne, color: GRIS }}>{[f.etablissement, f.lieu].filter(Boolean).join(", ")}</p>
              {f.detail ? <p style={ligne}>{f.detail}</p> : null}
            </div>
          ))}
        </section>
      ) : null}

      {cv.competences.length ? (
        <section style={{ breakInside: "avoid" }}>
          <Titre>{t.competences}</Titre>
          <p style={ligne}>{cv.competences.join(" · ")}</p>
        </section>
      ) : null}

      {cv.langues.length ? (
        <section style={{ breakInside: "avoid" }}>
          <Titre>{t.langues}</Titre>
          <p style={ligne}>{cv.langues.map((l) => `${l.langue} (${l.niveau === "Langue maternelle" ? t.maternelle : l.niveau})`).join(" · ")}</p>
        </section>
      ) : null}

      {cv.certifications.length ? (
        <section style={{ breakInside: "avoid" }}>
          <Titre>{t.certifications}</Titre>
          <ul style={{ margin: 0, paddingLeft: 16, listStyle: "disc" }}>
            {cv.certifications.map((c) => (
              <li key={c} style={ligne}>
                {c}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {cv.centres.length ? (
        <section style={{ breakInside: "avoid" }}>
          <Titre>{t.centres}</Titre>
          <p style={ligne}>{cv.centres.join(" · ")}</p>
        </section>
      ) : null}

      {norme.signature && aujourdhui ? (
        <p style={{ ...ligne, marginTop: 26, color: GRIS }}>
          {i.ville ? `${i.ville}, ` : ""}
          {String(aujourdhui.getDate()).padStart(2, "0")}.{String(aujourdhui.getMonth() + 1).padStart(2, "0")}.{aujourdhui.getFullYear()}
        </p>
      ) : null}
    </article>
  );
}

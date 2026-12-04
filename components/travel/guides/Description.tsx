// Description d'un guide, façon Chariow, avec des boutons d'achat placés entre les parties.
//  * guides vendus sur une page produit Chariow : leur description recopiée (HTML), coupée aux grands titres ;
//  * les autres : une description complète écrite à partir de leurs données, illustrée de photos libres du pays.

import type { ReactNode } from "react";
import type { GuideEbook } from "@/lib/travel/guides-ebooks";

type Photo = { src: string; alt: string };

// Photos libres (Wikimedia Commons, 900 × 600) choisies pour chaque guide sans page produit Chariow.
export const PHOTOS_DESCRIPTION: Record<string, { photos: Photo[]; credit: string }> = {
  "australie-immigration": {
    photos: [
      { src: "/guides/description/australie-immigration-1.webp", alt: "L'opéra et le pont de Sydney" },
      { src: "/guides/description/australie-immigration-2.webp", alt: "Le campus de l'université de Melbourne" },
      { src: "/guides/description/australie-immigration-3.webp", alt: "Le pont d'Elizabeth Quay à Perth" },
    ],
    credit: "Photos de la description : DXR, Canley, Dietmar Rabich (CC BY-SA 4.0), Wikimedia Commons",
  },
  "canada-immigration": {
    photos: [
      { src: "/guides/description/canada-immigration-1.webp", alt: "Toronto la nuit" },
      { src: "/guides/description/canada-immigration-2.webp", alt: "Le Vieux-Port de Montréal" },
      { src: "/guides/description/canada-immigration-3.webp", alt: "False Creek à Vancouver" },
    ],
    credit: "Photos de la description : Wladyslaw (CC BY-SA 3.0), Sarran Hamilton, Miranda Kopetzky (CC BY-SA 4.0), Wikimedia Commons",
  },
  "canada-bourse": {
    photos: [
      { src: "/guides/description/canada-bourse-1.webp", alt: "L'université McGill à Montréal" },
      { src: "/guides/description/canada-bourse-2.webp", alt: "Une remise de diplômes" },
    ],
    credit: "Photos de la description : DXR (CC BY-SA 4.0), Faustin Tuyambaze (CC0), Wikimedia Commons",
  },
  "immigration-facile-3-pays": {
    photos: [
      { src: "/guides/description/immigration-facile-3-pays-1.webp", alt: "Des voyageurs dans un aéroport" },
      { src: "/guides/description/immigration-facile-3-pays-2.webp", alt: "Des valises de voyage" },
      { src: "/guides/description/immigration-facile-3-pays-3.webp", alt: "L'aile d'un avion au-dessus des nuages" },
    ],
    credit: "Photos de la description : Benlisquare (CC BY-SA 4.0), T T (CC0), Tobias1984 (CC BY-SA 3.0), Wikimedia Commons",
  },
};

/** Coupe une description HTML aux grands titres, en environ `n` morceaux de même longueur. */
export function couperHtml(html: string, n: number): string[] {
  const morceaux = html.split(/(?=<h[12][\s>])/i).filter((m) => m.trim());
  if (morceaux.length <= 1) return [html];
  const total = html.length;
  const parts: string[] = [];
  let courant = "";
  for (const m of morceaux) {
    courant += m;
    if (courant.length >= total / n && parts.length < n - 1) {
      parts.push(courant);
      courant = "";
    }
  }
  if (courant) parts.push(courant);
  return parts;
}

function Img({ p, priorite = false }: { p: Photo; priorite?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={p.src} alt={p.alt} width={900} height={600} loading={priorite ? "eager" : "lazy"} decoding="async" />;
}

/** Description complète écrite à partir des données du guide, coupée en 3 parties. */
export function partiesEcrites(g: GuideEbook): ReactNode[] {
  const photos = PHOTOS_DESCRIPTION[g.slug]?.photos ?? [];
  const pays = g.pays.length > 1 ? `${g.pays.slice(0, -1).join(", ")} ou ${g.pays.at(-1)}` : g.pays[0];
  return [
    <>
      <h1>{g.accroche[0]}</h1>
      {g.accroche.slice(1).map((p) => (
        <p key={p}>{p}</p>
      ))}
      {photos[0] ? <Img p={photos[0]} priorite /> : null}
      <h2>
        <strong>Pourquoi ce guide va vous faire gagner du temps et de l&apos;argent</strong>
      </h2>
      <ul>
        {g.pourquoi.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p>{g.descriptionLongue}</p>
    </>,
    <>
      {g.imaginez?.length ? (
        <>
          <h2>
            <strong>Imaginez un instant…</strong>
          </h2>
          {g.imaginez.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </>
      ) : null}
      {photos[1] ? <Img p={photos[1]} /> : null}
      <h2>
        <strong>{g.sommaireTitre}</strong>
      </h2>
      {g.sommaire.map((s, i) => (
        <h3 key={s}>
          <strong>
            Chapitre {i + 1} :
          </strong>{" "}
          {s}
        </h3>
      ))}
    </>,
    <>
      <h2>
        <strong>Ce guide est fait pour vous si…</strong>
      </h2>
      <ul>
        <li>vous voulez partir vers {pays} et vous ne savez pas par où commencer ;</li>
        <li>vous ne voulez plus payer une agence des centaines de milliers de francs pour des démarches que vous pouvez faire vous-même ;</li>
        <li>vous voulez connaître les vrais montants avant de vous lancer, sans mauvaise surprise ;</li>
        <li>vous voulez des explications simples, en français, avec les liens officiels.</li>
      </ul>
      {photos[2] ? <Img p={photos[2]} /> : null}
      <h2>
        <strong>Comment ça marche ?</strong>
      </h2>
      <h3>
        <strong>1. Cliquez sur le bouton</strong> et payez par Mobile Money ou par carte, en quelques secondes.
      </h3>
      <h3>
        <strong>2. Recevez le guide tout de suite</strong> par email, en PDF, lisible sur téléphone et sur ordinateur.
      </h3>
      <h3>
        <strong>3. Suivez les étapes à votre rythme</strong> et montez votre dossier vous-même, sans agence.
      </h3>
      <h2>
        <strong>Ce que vous recevez</strong>
      </h2>
      <ul>
        <li>Le guide complet en PDF, à garder pour toujours</li>
        <li>Les démarches étape par étape, avec les liens officiels</li>
        <li>Le budget réel à prévoir, poste par poste</li>
        <li>Une réponse à vos questions par WhatsApp</li>
      </ul>
      <p>
        <strong>📥 Téléchargez-le maintenant et faites le premier pas vers {pays}.</strong>
      </p>
    </>,
  ];
}

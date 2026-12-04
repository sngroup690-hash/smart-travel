// Couverture d'un guide présentée comme un vrai livre en 3D (photo du pays, titre en grosses lettres).
// Animée en CSS seulement : le livre flotte, se redresse au survol et un reflet passe dessus.

import Image from "next/image";
import { cx } from "@/components/ui/base";
import { Drapeau } from "@/components/travel/Drapeau";
import type { GuideEbook } from "@/lib/travel/guides-ebooks";

// Drapeau en image (code pays) ou symbole tel quel (🌍), car Windows n'affiche pas les drapeaux en caractères.
export function DrapeauxGuide({ codes, taille = 16 }: { codes: string[]; taille?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {codes.map((d) =>
        /^[A-Z]{2}$/.test(d) ? (
          <Drapeau key={d} code={d} taille={taille} />
        ) : (
          <span key={d} style={{ fontSize: taille * 1.1, lineHeight: 1 }}>
            {d}
          </span>
        ),
      )}
    </span>
  );
}

export function CouvertureLivre({
  guide,
  className,
  priorite = false,
  anime = true,
}: {
  guide: GuideEbook;
  className?: string;
  priorite?: boolean;
  anime?: boolean;
}) {
  const c = guide.couverture;
  return (
    <div className={cx("livre-scene relative mx-auto w-full", className)} style={{ perspective: "1400px" }}>
      <div className={cx("livre relative aspect-[3/4] w-full", anime && "livre-flotte")}>
        {/* Tranche des pages, à droite, derrière la couverture */}
        <div
          aria-hidden
          className="absolute top-[1.2%] right-[-3.2%] bottom-[1.2%] w-[4%] rounded-r-[3px]"
          style={{
            background: "repeating-linear-gradient(90deg, #f4f1e8 0 1px, #d9d4c7 1px 2px)",
            transform: "translateZ(-2px)",
            boxShadow: "inset -2px 0 4px rgb(0 0 0 / 0.25)",
          }}
        />
        {/* Couverture */}
        <div
          className="absolute inset-0 overflow-hidden rounded-[4px_10px_10px_4px] bg-[#011A14]"
          style={{ containerType: "inline-size", boxShadow: "0 30px 60px -20px rgb(0 0 0 / 0.65), 0 10px 20px -10px rgb(0 0 0 / 0.5)" }}
        >
          {/* Photo(s) */}
          {c.photos.length === 1 ? (
            <Image src={c.photos[0]} alt="" fill priority={priorite} className="object-cover" sizes="(max-width: 1024px) 80vw, 380px" />
          ) : (
            <div className="absolute inset-0 flex flex-col">
              {c.photos.map((p) => (
                <div key={p} className="relative flex-1 border-b border-[#011A14]">
                  <Image src={p} alt="" fill priority={priorite} className="object-cover" sizes="(max-width: 1024px) 80vw, 380px" />
                </div>
              ))}
            </div>
          )}
          {/* Voile vert nuit */}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgb(1 26 20 / 0.82) 0%, rgb(1 26 20 / 0.15) 38%, rgb(1 26 20 / 0.35) 62%, rgb(1 26 20 / 0.96) 100%)",
            }}
          />
          {/* Dos du livre : pli et ombre */}
          <div
            aria-hidden
            className="absolute inset-y-0 left-0 w-[7%]"
            style={{
              background: `linear-gradient(90deg, rgb(0 0 0 / 0.55), ${c.accent}55 45%, rgb(255 255 255 / 0.18) 60%, transparent)`,
            }}
          />

          {/* Haut : marque */}
          <div className="absolute top-[5%] right-[7%] left-[12%] flex items-center justify-between">
            <span className="font-titre font-bold tracking-[0.18em] text-[#ffffff] uppercase" style={{ fontSize: "3.6cqw" }}>
              Smart TRAVEL Guide
            </span>
            <span className="font-titre font-bold text-[#FFD400]" style={{ fontSize: "3.6cqw" }}>
              2026
            </span>
          </div>

          {/* Titre */}
          <div className="absolute top-[14%] right-[7%] left-[12%]">
            <p className="font-titre leading-[0.95] font-extrabold text-[#ffffff] uppercase" style={{ fontSize: "9.5cqw" }}>
              {c.haut}
            </p>
            <p
              className="font-titre leading-[0.95] font-extrabold uppercase"
              style={{
                fontSize: c.bas.includes(" ") && c.bas.length > 11 ? "9.5cqw" : `${Math.min(13, 112 / c.bas.length).toFixed(1)}cqw`,
                color: c.accent,
                textShadow: "0 2px 18px rgb(0 0 0 / 0.45)",
              }}
            >
              {c.bas}
            </p>
            <span aria-hidden className="mt-[4cqw] block h-[0.9cqw] w-[18cqw] rounded-full bg-[#FFD400]" />
          </div>

          {/* Bas : promesse + drapeaux */}
          <div className="absolute right-[7%] bottom-[5%] left-[12%] flex flex-col gap-[2.5cqw]">
            <p
              className="rounded-[2cqw] border border-[rgba(255,255,255,0.25)] bg-[rgba(1,26,20,0.55)] px-[3.5cqw] py-[2.5cqw] font-semibold text-[#ffffff] backdrop-blur-sm"
              style={{ fontSize: "4cqw", lineHeight: 1.3 }}
            >
              {c.mention}
            </p>
            <div className="flex items-center justify-between">
              <span className="flex gap-[1.5cqw] [&_img]:!h-[6cqw] [&_img]:!w-[8cqw] [&_span]:!text-[6cqw]">
                <DrapeauxGuide codes={guide.drapeaux} />
              </span>
              <span className="font-semibold tracking-wide text-[rgba(255,255,255,0.8)] uppercase" style={{ fontSize: "3.2cqw" }}>
                Guide PDF
              </span>
            </div>
          </div>

          {/* Reflet qui passe */}
          {anime ? <div aria-hidden className="livre-reflet pointer-events-none absolute inset-0" /> : null}
        </div>
      </div>
      {/* Ombre au sol */}
      <div
        aria-hidden
        className="livre-ombre mx-auto mt-[6%] h-[18px] w-[70%] rounded-[50%]"
        style={{ background: "radial-gradient(closest-side, rgb(0 0 0 / 0.45), transparent)" }}
      />
    </div>
  );
}

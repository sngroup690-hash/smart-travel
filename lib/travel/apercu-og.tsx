// Image d'aperçu (1200 × 630) des liens partagés sur WhatsApp et Facebook, pour les pages publiques
// (Frank : chaque lien partagé a son aperçu). Fabriquée par Next à la construction, aux couleurs de Smart TRAVEL.
import { ImageResponse } from "next/og";

export const TAILLE_OG = { width: 1200, height: 630 };

export function imageApercu(surTitre: string, titre: string, texte: string, puces: string[]) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #011A14 0%, #0B3D2E 60%, #0f5a3f 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: "#1f9d63", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 18, height: 18, borderRadius: 9, background: "#FFD400" }} />
          </div>
          <div style={{ fontSize: 30, fontWeight: 700 }}>Smart TRAVEL</div>
          <div style={{ marginLeft: "auto", fontSize: 24, color: "#FFD400", fontWeight: 700 }}>{surTitre}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, maxWidth: 1000 }}>{titre}</div>
          <div style={{ fontSize: 32, color: "rgba(255,255,255,0.85)", lineHeight: 1.3, maxWidth: 980 }}>{texte}</div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {puces.map((p) => (
            <div key={p} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, border: "2px solid rgba(255,212,0,0.7)", fontSize: 26, color: "#FFD400", fontWeight: 700 }}>
              {p}
            </div>
          ))}
        </div>
      </div>
    ),
    TAILLE_OG,
  );
}

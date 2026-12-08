import { ImageResponse } from "next/og";
import { GUIDES } from "@/lib/travel/guides-ebooks";

// fabriquée à chaque demande, comme avant (le « runtime edge » était propre à Vercel ; Cloudflare depuis le 08/12/2026)
export const dynamic = "force-dynamic";
export const alt = "Guides Pratiques d'Immigration — Smart TRAVEL";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #060d09 0%, #0d2218 50%, #060d09 100%)",
          padding: "60px 80px",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
          <div
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              background: "linear-gradient(180deg, #3fe08e, #2fd17f)",
            }}
          />
          <span style={{ color: "#3fe08e", fontSize: "22px", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" as const }}>
            Smart Travel Guide
          </span>
        </div>
        <h1 style={{ color: "#f2f7f4", fontSize: "56px", fontWeight: 700, lineHeight: 1.1, margin: "0 0 20px" }}>
          Immigrez sans agence, guide en main
        </h1>
        <p style={{ color: "#9db0a5", fontSize: "24px", lineHeight: 1.5, margin: 0 }}>
          {GUIDES.length} guides PDF complets · Luxembourg, Allemagne, Canada, Australie et 120 pays · Paiement Mobile Money
        </p>
        <div style={{ display: "flex", gap: "16px", marginTop: "32px" }}>
          {["🇱🇺", "🇩🇪", "🇨🇦", "🇦🇺", "🌍"].map((d) => (
            <span key={d} style={{ fontSize: "42px" }}>{d}</span>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}

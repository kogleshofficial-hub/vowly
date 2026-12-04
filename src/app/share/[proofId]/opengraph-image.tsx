import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { getPublicShareCard } from "@/lib/share-card";

export const alt = "A VOWLY shared check-in";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ proofId: string }>;
}) {
  const { proofId } = await params;
  const card = await getPublicShareCard(proofId);
  if (!card) notFound();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 76px",
          background: "linear-gradient(135deg, #171A1C 0%, #111315 58%, #241B18 100%)",
          color: "#FAF9F6",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 42, height: 42, borderRadius: 13, background: "#D95D39", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 25, fontWeight: 900 }}>V</div>
            <span style={{ fontSize: 31, fontWeight: 900, letterSpacing: 2 }}>VOWLY</span>
          </div>
          <span style={{ fontSize: 17, letterSpacing: 4, color: "#F2A48C", fontWeight: 800 }}>A PROMISE KEPT</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 18, letterSpacing: 5, color: "#F2A48C", fontWeight: 800 }}>LIVE CHECK-IN</div>
          <div style={{ fontSize: 72, fontWeight: 900, letterSpacing: -3, lineHeight: 1.03 }}>I kept my vow.</div>
          <div style={{ fontSize: 27, color: "#B7BBC2" }}>One small promise, kept today.</div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderTop: "1px solid rgba(255,255,255,.15)", paddingTop: 27 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ fontSize: 15, color: "#B7BBC2", letterSpacing: 3 }}>SHARED BY</span>
            <span style={{ fontSize: 31, fontWeight: 800 }}>{card.username.slice(0, 32)}</span>
            <span style={{ fontSize: 17, color: "#B7BBC2" }}>{card.rank_tier} · {card.proof_date}</span>
          </div>
          <div style={{ display: "flex", gap: 52 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 7 }}>
              <span style={{ fontSize: 14, color: "#B7BBC2", letterSpacing: 2 }}>STREAK</span>
              <span style={{ fontSize: 57, color: "#F2A45D", fontWeight: 900 }}>{card.current_streak}d</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 7 }}>
              <span style={{ fontSize: 14, color: "#B7BBC2", letterSpacing: 2 }}>XP EARNED</span>
              <span style={{ fontSize: 57, color: "#F2A48C", fontWeight: 900 }}>+{card.xp_earned}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}

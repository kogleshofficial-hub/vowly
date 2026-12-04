import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { getPublicResilienceInvite } from "@/lib/resilience-invite";

export const alt = "A private VOWLY squad invitation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const invite = await getPublicResilienceInvite(code);
  if (!invite) notFound();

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
          background: "linear-gradient(135deg, #FAF9F6 0%, #FFFFFF 58%, #F7EAE4 100%)",
          color: "#111315",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 44, height: 44, borderRadius: 14, background: "#D95D39", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 26, fontWeight: 900 }}>V</div>
            <span style={{ fontSize: 31, fontWeight: 900, letterSpacing: 2 }}>VOWLY</span>
          </div>
          <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: 4, color: "#A84123" }}>PRIVATE SQUAD INVITE</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: 4, color: "#A84123" }}>A FRIEND SAVED YOU A PLACE</span>
          <span style={{ fontSize: 66, fontWeight: 900, letterSpacing: -2, lineHeight: 1.05 }}>{invite.squad_name.slice(0, 34)}</span>
          <span style={{ fontSize: 25, color: "#525866" }}>A small circle for real habits and steady support.</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderTop: "1px solid rgba(17,19,21,.12)", paddingTop: 28 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ fontSize: 14, color: "#626A75", letterSpacing: 2 }}>SQUAD CYCLE</span>
            <span style={{ fontSize: 43, fontWeight: 900 }}>{invite.charter_duration_days} days</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
            <span style={{ fontSize: 14, color: "#626A75", letterSpacing: 2 }}>OPEN PLACES</span>
            <span style={{ fontSize: 43, fontWeight: 900, color: "#A84123" }}>{invite.open_spots} / 4</span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}

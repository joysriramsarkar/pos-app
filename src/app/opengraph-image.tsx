import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt =
  "Onuron POS — smart billing, inventory and credit tracking for Bangladeshi shops";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Generated social share card (1200x630). Latin-only copy keeps glyphs
 * reliable across every crawler/social renderer.
 */
export default function OpengraphImage(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #eef2ff 0%, #ffffff 55%, #ecfeff 100%)",
          color: "#1e1b4b",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "#4f46e5",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            OP
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: -0.5 }}>
              Onuron POS
            </span>
            <span style={{ fontSize: 20, color: "#4338ca" }}>pos.onuron.org</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 }}>
            Smart POS for Shops
          </div>
          <div style={{ fontSize: 36, fontWeight: 600, letterSpacing: -1, lineHeight: 1.15, color: "#3730a3" }}>
            Billing · Inventory · Credit Tracking
          </div>
          <div style={{ fontSize: 27, color: "#475569", marginTop: 8 }}>
            Android app &amp; web portal — works offline, syncs when back online
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["Fast Billing", "Stock Control", "Sales Reports"].map((label) => (
            <div
              key={label}
              style={{
                padding: "12px 22px",
                borderRadius: 999,
                border: "2px solid #c7d2fe",
                background: "#ffffff",
                fontSize: 22,
                fontWeight: 600,
                color: "#4338ca",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}

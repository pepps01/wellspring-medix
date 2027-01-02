import { ImageResponse } from "next/og";
import { SITE_NAME, STORE } from "@/lib/site";

export const alt = "Wellspring-Medix Pharmacy — online pharmacy in Surulere, Lagos";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview image shown when the site is shared on WhatsApp, Facebook, X and LinkedIn. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <svg width="120" height="120" viewBox="0 0 100 100">
            <g fill="#12B5E8">
              <rect x="34" y="6" width="32" height="88" rx="10" />
              <rect x="6" y="34" width="88" height="32" rx="10" />
            </g>
            <path d="M62 0C70 45 30 55 38 100" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          </svg>
          <div style={{ fontSize: 64, fontWeight: 700, color: "#0B1F3A" }}>{SITE_NAME}</div>
        </div>
        <div style={{ marginTop: 48, fontSize: 40, color: "#3B4A63", lineHeight: 1.3 }}>
          Medicines, vitamins and health devices delivered or ready for pickup.
        </div>
        <div style={{ marginTop: 28, fontSize: 30, color: "#EC2D84", fontWeight: 600 }}>
          {`Upload a prescription · Pharmacist advice · ${STORE.locality}, Lagos`}
        </div>
      </div>
    ),
    { ...size },
  );
}

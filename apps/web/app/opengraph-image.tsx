import { ImageResponse } from "next/og";
import { siteConfig } from "@/components/site/site-data";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px",
          background:
            "radial-gradient(circle at top right, rgba(180,240,70,0.18), transparent 42%), radial-gradient(circle at bottom left, rgba(125,211,252,0.12), transparent 36%), linear-gradient(135deg, #0d110f, #161b18)",
          color: "#f3f5f4",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 24,
            letterSpacing: "0.3em",
            textTransform: "uppercase",
            color: "#b4f046",
          }}
        >
          <div>{siteConfig.brandName.toUpperCase()}</div>
          <div>Events &amp; Hackathons</div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            maxWidth: "900px",
          }}
        >
          <div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1.12 }}>
            Flagship Hackathons, Coding Sprints &amp; Live Challenges.
          </div>
          <div style={{ fontSize: 27, lineHeight: 1.45, color: "#95a39b" }}>
            Register your team, explore problem statements, and view live judging scores and verified winner showcases.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 28,
            color: "#7dd3fc",
          }}
        >
          <div>{siteConfig.name}</div>
          <div>{siteConfig.url.replace(/^https?:\/\//, "")}</div>
        </div>
      </div>
    ),
    size,
  );
}

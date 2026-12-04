import { createMetadata } from "@/components/site/metadata";
import { siteConfig } from "@/components/site/site-data";
import { CoHostForm } from "@/components/site/co-host-form";
import { BreadcrumbStructuredData } from "@/components/site/structured-data";

export const metadata = createMetadata({
  title: "Co-Host or Sponsor an Event",
  description: `Partner with ${siteConfig.brandName} to co-host hackathons, coding sprints, campus challenges, or sponsor developer tracks.`,
  path: "/co-host",
  keywords: [
    "co-host hackathon",
    "sponsor tech event",
    "campus hackathon partner",
    `${siteConfig.brandName} co-host`,
  ],
});

const HIGHLIGHTS = [
  {
    title: "End-to-End Portal & Registration",
    description:
      "Custom team & solo registration forms, automatic reference IDs, waitlists, and instant participant notifications.",
  },
  {
    title: "Live Jury Evaluation & Leaderboards",
    description:
      "Dedicated judge passcodes, configurable scoring rubrics, real-time scorecards, and verified winner showcases.",
  },
  {
    title: "Co-Branded Challenges & Tracks",
    description:
      "Feature your institution, community, or sponsor bounties directly on the portal with full schedule & FAQ support.",
  },
];

export default function CoHostPage() {
  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: "Events", path: "/events" },
          { name: "Co-Host Event", path: "/co-host" },
        ]}
      />

      <main
        id="main-content"
        style={{
          padding: "clamp(96px, 12vw, 136px) clamp(1rem, 4vw, 2rem) 4.5rem",
          width: "100%",
          boxSizing: "border-box",
          overflowX: "hidden",
        }}
      >
        <div style={{ maxWidth: "1140px", margin: "0 auto", width: "100%" }}>
          {/* Hero Header */}
          <div style={{ maxWidth: "740px", marginBottom: "2.5rem" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "5px 12px",
                borderRadius: "999px",
                background: "rgba(180, 240, 70, 0.1)",
                border: "1px solid rgba(180, 240, 70, 0.25)",
                color: "#b4f046",
                fontSize: "0.74rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "1rem",
              }}
            >
              {siteConfig.brandName} Partnerships
            </div>

            <h1
              style={{
                fontSize: "clamp(2rem, 4.2vw, 3rem)",
                fontWeight: 800,
                lineHeight: 1.12,
                color: "#f3f5f4",
                margin: "0 0 0.85rem",
                letterSpacing: "-0.02em",
              }}
            >
              Co-Host or Sponsor an{" "}
              <span style={{ color: "#b4f046" }}>Event</span>
            </h1>

            <p
              style={{
                fontSize: "clamp(0.98rem, 1.6vw, 1.08rem)",
                color: "#95a39b",
                lineHeight: 1.65,
                margin: 0,
              }}
            >
              Collaborate with {siteConfig.brandName} to run high-impact hackathons,
              coding sprints, and builder challenges at your campus, company, or
              developer community.
            </p>
          </div>

          {/* 2-Column Content */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))",
              gap: "clamp(1.25rem, 3vw, 2rem)",
              alignItems: "start",
            }}
          >
            {/* Left Info Column */}
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem", minWidth: 0 }}>
              {HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  style={{
                    background: "rgba(22, 27, 24, 0.78)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    borderRadius: "16px",
                    padding: "1.25rem 1.35rem",
                  }}
                >
                  <h3
                    style={{
                      fontSize: "1rem",
                      fontWeight: 700,
                      color: "#f3f5f4",
                      margin: "0 0 0.4rem",
                    }}
                  >
                    {item.title}
                  </h3>
                  <p
                    style={{
                      fontSize: "0.88rem",
                      color: "#95a39b",
                      lineHeight: 1.55,
                      margin: 0,
                    }}
                  >
                    {item.description}
                  </p>
                </div>
              ))}

              <div
                style={{
                  background:
                    "linear-gradient(145deg, rgba(180, 240, 70, 0.07), rgba(22, 27, 24, 0.9))",
                  border: "1px solid rgba(180, 240, 70, 0.2)",
                  borderRadius: "16px",
                  padding: "1.25rem 1.35rem",
                }}
              >
                <div
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "#b4f046",
                    marginBottom: "0.4rem",
                  }}
                >
                  Direct Reach
                </div>
                <p
                  style={{
                    fontSize: "0.86rem",
                    color: "#cdd6d0",
                    margin: "0 0 0.75rem",
                    lineHeight: 1.5,
                  }}
                >
                  Prefer email or quick chat? Reach our organizing team directly:
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.86rem" }}>
                  <a
                    href={`mailto:${siteConfig.email}`}
                    style={{ color: "#f3f5f4", textDecoration: "none", fontWeight: 600 }}
                  >
                    ✉ {siteConfig.email}
                  </a>
                  <a
                    href={siteConfig.phoneHref}
                    style={{ color: "#95a39b", textDecoration: "none" }}
                  >
                    ☎ {siteConfig.phone}
                  </a>
                </div>
              </div>
            </div>

            {/* Right Form Column */}
            <CoHostForm brandName={siteConfig.brandName} />
          </div>
        </div>
      </main>
    </>
  );
}

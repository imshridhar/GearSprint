export default function EventsLoading() {
  return (
    <main style={{ minHeight: "100vh", position: "relative", overflowX: "hidden" }}>
      <div
        style={{
          maxWidth: "1240px",
          margin: "0 auto",
          padding: "clamp(132px, 12vw, 156px) 1.5rem 6rem",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "16px",
            marginBottom: "2.75rem",
          }}
        >
          <div
            style={{
              width: "min(540px, 82vw)",
              height: "48px",
              borderRadius: "14px",
              background: "rgba(28, 35, 31, 0.55)",
            }}
          />
          <div
            style={{
              width: "min(620px, 90vw)",
              height: "20px",
              borderRadius: "999px",
              background: "rgba(28, 35, 31, 0.4)",
            }}
          />
        </div>

        <div
          style={{
            height: "68px",
            borderRadius: "16px",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            background: "rgba(22, 27, 24, 0.72)",
            marginBottom: "2rem",
          }}
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: "1.5rem",
          }}
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              style={{
                height: "320px",
                borderRadius: "18px",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                background: "rgba(22, 27, 24, 0.68)",
                padding: "1.5rem",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              <div
                style={{
                  width: "55%",
                  height: "22px",
                  borderRadius: "999px",
                  background: "rgba(180, 240, 70, 0.12)",
                }}
              />
              <div
                style={{
                  width: "88%",
                  height: "28px",
                  borderRadius: "10px",
                  background: "rgba(255, 255, 255, 0.06)",
                }}
              />
              <div
                style={{
                  width: "100%",
                  height: "64px",
                  borderRadius: "10px",
                  background: "rgba(255, 255, 255, 0.04)",
                }}
              />
              <div
                style={{
                  marginTop: "auto",
                  height: "42px",
                  borderRadius: "10px",
                  background: "rgba(180, 240, 70, 0.12)",
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

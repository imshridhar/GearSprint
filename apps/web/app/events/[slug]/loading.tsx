export default function EventDetailLoading() {
  return (
    <main style={{ minHeight: "100vh", position: "relative", overflowX: "hidden" }}>
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "clamp(132px, 12vw, 156px) 1.5rem 6rem",
          display: "flex",
          flexDirection: "column",
          gap: "24px",
        }}
      >
        <div
          style={{
            width: "180px",
            height: "28px",
            borderRadius: "999px",
            background: "rgba(180, 240, 70, 0.12)",
          }}
        />
        <div
          style={{
            height: "240px",
            borderRadius: "24px",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            background: "rgba(22, 27, 24, 0.78)",
          }}
        />
        <div
          style={{
            height: "360px",
            borderRadius: "20px",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            background: "rgba(22, 27, 24, 0.55)",
          }}
        />
      </div>
    </main>
  );
}

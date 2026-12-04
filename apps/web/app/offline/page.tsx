import Link from "next/link";
import { siteConfig } from "@/components/site/site-data";

export const metadata = {
  title: { absolute: `Offline — ${siteConfig.name}` },
  description: "You are currently offline.",
  robots: {
    index: false,
    follow: false,
    noarchive: true,
    nocache: true,
  },
};

export default function OfflinePage() {
  return (
    <main
      id="main-content"
      className="flex min-h-[80vh] flex-col items-center justify-center px-4 py-20 text-center"
      style={{ background: "var(--background, #0d110f)", color: "var(--foreground, #f3f5f4)" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon-192.png"
        alt={siteConfig.name}
        className="h-20 w-20 rounded-2xl object-cover shadow-2xl"
        style={{
          border: "1px solid rgba(180, 240, 70, 0.35)",
          boxShadow: "0 0 30px rgba(180, 240, 70, 0.2)",
        }}
      />

      <p className="section-kicker mt-8" style={{ color: "var(--gold, #b4f046)" }}>
        Connection Paused
      </p>

      <h1
        className="mt-3 text-3xl sm:text-5xl font-bold tracking-tight"
        style={{ fontFamily: "var(--font-display, Poppins, sans-serif)" }}
      >
        You&apos;re Offline
      </h1>

      <p
        className="mt-4 max-w-md text-base leading-relaxed"
        style={{ color: "var(--muted, #95a39b)" }}
      >
        We couldn&apos;t reach the live network. Saved cached pages of {siteConfig.name}
        are still available, and this page will refresh once your
        internet returns.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Link href="/" className="btn btn-primary" style={{ padding: "10px 20px" }}>
          Try Reloading
        </Link>
        <Link href="/events" className="btn btn-ghost" style={{ padding: "10px 20px" }}>
          Cached Events
        </Link>
      </div>
    </main>
  );
}

/**
 * Notifies the public events portal to purge its ISR cache immediately after
 * admin changes (Show/Hide, create, edit, delete, winners, or results publish).
 * Runs non-blocking with a short timeout so admin actions never stall.
 */
export function triggerWebRevalidation(slug?: string): void {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const secret = process.env.REVALIDATE_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret || !siteUrl) return;

  setImmediate(() => {
    fetch(`${siteUrl}/api/revalidate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ slug }),
      signal: AbortSignal.timeout(1500),
    }).catch(() => {
      // Non-fatal: web ISR will still refresh on schedule if web app is offline.
    });
  });
}

"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

/**
 * Registers the service worker and automatically enrolls the admin device
 * for Web Push notifications once authenticated.
 */
export function PwaRegister() {
  const { status } = useSession();

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("[Admin PWA] Service worker registration failed:", err);
      });
    }
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;

    const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublic) return;

    let cancelled = false;

    async function subscribeAdmin() {
      try {
        if (!("Notification" in window) || !("serviceWorker" in navigator)) {
          return;
        }

        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();

        if (!sub) {
          if (Notification.permission === "default") {
            // Can be requested on user action or auto-prompted
            const perm = await Notification.requestPermission();
            if (perm !== "granted") return;
          } else if (Notification.permission !== "granted") {
            return;
          }

          if (!vapidPublic) return;
          const applicationServerKey = urlBase64ToUint8Array(vapidPublic);
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          });
        }

        if (cancelled || !sub) return;

        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sub),
        });
      } catch (err) {
        // Push is an enhancement; ignore transient network issues
        console.log("[PWA] Push subscription info:", err);
      }
    }

    subscribeAdmin();

    return () => {
      cancelled = true;
    };
  }, [status]);

  return null;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = globalThis.atob(base64);
  const arr = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

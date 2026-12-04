"use client";

import { useState, useEffect } from "react";
import { urlBase64ToUint8Array } from "./pwa-register";

export function PushNotificationControl() {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator) {
      setIsSupported(true);
      navigator.serviceWorker.ready.then(async (reg) => {
        try {
          const sub = await reg.pushManager.getSubscription();
          setIsSubscribed(Boolean(sub));
        } catch {
          setIsSubscribed(false);
        }
      });
    }
  }, []);

  async function handleEnablePush() {
    setLoading(true);
    setTestResult(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setTestResult("Permission was not granted.");
        setLoading(false);
        return;
      }

      const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidPublic) {
        setTestResult("Push service is not configured on this server.");
        setLoading(false);
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const applicationServerKey = urlBase64ToUint8Array(vapidPublic);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub),
      });

      if (res.ok) {
        setIsSubscribed(true);
        setTestResult("This device will now receive instant lead alerts.");
      } else {
        setTestResult("Failed to save subscription on server.");
      }
    } catch (e: any) {
      setTestResult("Error: " + (e?.message || "unknown error"));
    } finally {
      setLoading(false);
    }
  }

  async function handleSendTestPush() {
    setLoading(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setTestResult("Test push dispatched — check your notifications.");
      } else {
        setTestResult(data.error || "Failed to dispatch test push.");
      }
    } catch (e: any) {
      setTestResult("Error: " + (e?.message || "unknown error"));
    } finally {
      setLoading(false);
    }
  }

  if (!isSupported) return null;

  return (
    <div className="push-panel">
      <div className="push-row">
        <span className="push-status">
          Push alerts{" "}
          <span className="push-hint">
            {isSubscribed ? "· active on this device" : "· not enabled"}
 </span>
 </span>

        {!isSubscribed ? (
          <button
            type="button"
            disabled={loading}
            onClick={handleEnablePush}
            className="btn btn-gold btn-sm"
          >
            {loading ? "Enabling…" : "Enable push alerts"}
          </button>
        ) : (
          <button
            type="button"
            disabled={loading}
            onClick={handleSendTestPush}
            className="btn btn-ghost btn-sm"
          >
            {loading ? "Sending…" : "Send test notification"}
          </button>
        )}
      </div>

      {testResult && <p className="push-result">{testResult}</p>}
    </div>
  );
}

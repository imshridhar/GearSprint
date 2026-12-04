"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { siteConfig } from "@/components/site/site-data";

const noopSubscribe = () => () => {};

function subscribeDisplayMode(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getStandaloneSnapshot() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function getIosSnapshot() {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const isIos = useSyncExternalStore(noopSubscribe, getIosSnapshot, () => false);
  const isStandalone = useSyncExternalStore(
    subscribeDisplayMode,
    getStandaloneSnapshot,
    () => false,
  );
  const [showPrompt, setShowPrompt] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);

  // The popup is reserved for visitors who submitted the lead form.
  useEffect(() => {
    const checkRegistered = () => {
      try {
        setIsRegistered(Boolean(localStorage.getItem("events-lead-registered")));
      } catch {
        setIsRegistered(false);
      }
    };

    checkRegistered();
    window.addEventListener("events:lead-registered", checkRegistered);
    window.addEventListener("storage", checkRegistered);
    return () => {
      window.removeEventListener("events:lead-registered", checkRegistered);
      window.removeEventListener("storage", checkRegistered);
    };
  }, []);

  useEffect(() => {
    if (getStandaloneSnapshot()) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  // Show only after form registration (and not within 24h of a dismiss).
  useEffect(() => {
    if (!isRegistered || isStandalone) return;

    let dismissedRecently = false;
    try {
      const dismissed = localStorage.getItem("events-pwa-dismissed");
      if (dismissed && Date.now() - parseInt(dismissed, 10) < 24 * 60 * 60 * 1000) {
        dismissedRecently = true;
      }
    } catch {
      dismissedRecently = true;
    }
    if (dismissedRecently) return;

    // Android/Chrome: wait for the install event; iOS has none, so show directly.
    if (deferredPrompt) {
      const timer = setTimeout(() => setShowPrompt(true), 1500);
      return () => clearTimeout(timer);
    }
    if (isIos) {
      const timer = setTimeout(() => setShowPrompt(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [isRegistered, isStandalone, isIos, deferredPrompt]);

  async function handleInstallClick() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setShowPrompt(false);
        try {
          localStorage.setItem("events-pwa-dismissed", Date.now().toString());
        } catch {
          // Ignore storage failures.
        }
      }
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosGuide((v) => !v);
    }
  }

  function handleDismiss() {
    setShowPrompt(false);
    localStorage.setItem("events-pwa-dismissed", Date.now().toString());
  }

  if (isStandalone || !showPrompt) return null;

  return (
    <aside
      aria-label="Install App"
      className="fixed bottom-5 left-4 right-4 z-50 mx-auto max-w-md print:hidden"
      style={{
        animation: "fadeIn 0.3s ease forwards",
      }}
    >
      <div
        className="rounded-2xl p-4 shadow-2xl backdrop-blur-xl"
        style={{
          background: "rgba(22, 27, 24, 0.96)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.6)",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt={siteConfig.brandName}
              className="h-11 w-11 shrink-0 rounded-xl object-cover"
              style={{
                border: "1px solid rgba(180, 240, 70, 0.4)",
                boxShadow: "0 0 16px rgba(180, 240, 70, 0.22)",
              }}
            />
            <div>
              <h4
                className="text-sm font-bold tracking-tight text-white"
                style={{ fontFamily: "var(--font-display, Poppins, sans-serif)" }}
              >
                Install {siteConfig.brandName}
              </h4>
              <p className="text-xs" style={{ color: "var(--muted, #95a39b)" }}>
                Fast 1-tap access to hackathons, schedules &amp; live results.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleInstallClick}
              className="btn btn-primary !py-2 !px-3.5 !text-xs font-bold whitespace-nowrap"
              data-cursor-hit
            >
              Install
            </button>
            <button
              onClick={handleDismiss}
              className="rounded-lg p-1.5 text-xs text-stone-400 hover:text-white transition"
              title="Close"
              aria-label="Close install prompt"
            >
              ×
            </button>
          </div>
        </div>

        {showIosGuide && (
          <div
            className="mt-3 border-t pt-3 text-xs space-y-1.5"
            style={{
              borderColor: "rgba(125, 211, 252, 0.15)",
              color: "var(--muted, #a6b0c2)",
            }}
          >
            <div className="font-semibold text-white">How to install on iPhone/iPad:</div>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Tap the <strong className="text-white">Share</strong> button (box with upward arrow) in Safari.
              </li>
              <li>
                Scroll down and select <strong className="text-white">Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong className="text-white">Add</strong> in the top-right corner.
              </li>
            </ol>
          </div>
        )}
      </div>
    </aside>
  );
}

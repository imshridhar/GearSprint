"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { siteConfig } from "./site-data";

export function StickyContactDock() {
  const pathname = usePathname();
  const [dockState, setDockState] = useState<{
    pathname: string;
    heroPassed: boolean;
    footerInView: boolean;
  } | null>(null);
  const isVisible =
    dockState?.pathname === pathname &&
    dockState.heroPassed &&
    !dockState.footerInView;
  const whatsappUrl = siteConfig.whatsappHref
    ? `${siteConfig.whatsappHref}?text=${encodeURIComponent(`Hi ${siteConfig.brandName}, I have a question about an upcoming event or hackathon.`)}`
    : "";
  const mailUrl = `mailto:${siteConfig.email}?subject=${encodeURIComponent(`Event Inquiry - ${siteConfig.name}`)}`;

  useEffect(() => {
    const pageHero = document.querySelector(".home-hero, .page-hero, .cap-section--hero .cap-header");
    const siteFooter = document.querySelector(".site-footer");

    let heroObserver: IntersectionObserver | null = null;
    if (pageHero) {
      heroObserver = new IntersectionObserver(([entry]) => {
        setDockState((prev) => ({
          pathname,
          heroPassed: !entry.isIntersecting,
          footerInView: prev?.pathname === pathname ? prev.footerInView : false,
        }));
      });
      heroObserver.observe(pageHero);
    }

    let footerObserver: IntersectionObserver | null = null;
    if (siteFooter) {
      footerObserver = new IntersectionObserver(
        ([entry]) => {
          setDockState((prev) => ({
            pathname,
            heroPassed: prev?.pathname === pathname ? prev.heroPassed : false,
            footerInView: entry.isIntersecting,
          }));
        },
        { threshold: 0.12 },
      );
      footerObserver.observe(siteFooter);
    }

    return () => {
      heroObserver?.disconnect();
      footerObserver?.disconnect();
    };
  }, [pathname]);

  return (
    <aside
      aria-label="Direct consultation channels"
      className="sticky-contact-dock"
      data-visible={isVisible}
      aria-hidden={!isVisible}
      inert={!isVisible}
      role="complementary"
    >
      {/* WhatsApp Quick Action */}
      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="sticky-action-btn sticky-action-whatsapp"
          aria-label={`Chat on WhatsApp with ${siteConfig.brandName}`}
          title={`Chat on WhatsApp (${siteConfig.phone})`}
          data-cursor-hit
        >
          <span className="sticky-action-pulse" aria-hidden="true" />
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="sticky-action-icon"
            aria-hidden="true"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          <span className="sticky-action-label">WhatsApp</span>
        </a>
      )}

      {/* Direct Email Quick Action */}
      <a
        href={mailUrl}
        className="sticky-action-btn sticky-action-mail"
        aria-label={`Send an email inquiry to ${siteConfig.brandName}`}
        title={`Email ${siteConfig.brandName} (${siteConfig.email})`}
        data-cursor-hit
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="sticky-action-icon"
          aria-hidden="true"
        >
          <rect width="20" height="16" x="2" y="4" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
        <span className="sticky-action-label">Email</span>
      </a>
    </aside>
  );
}

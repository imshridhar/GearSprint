"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navLinks, siteConfig } from "./site-data";
import { StickyContactDock } from "./sticky-contact-dock";

const DEV_CHUNK_RELOAD_KEY = "events-events-dev-chunk-reload";

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/events");
  return pathname === href;
}

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggleRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") {
      return;
    }

    const resetGuardTimeout = window.setTimeout(() => {
      try {
        sessionStorage.removeItem(DEV_CHUNK_RELOAD_KEY);
      } catch {}
    }, 5000);

    const reloadOnChunkError = (message?: string | null) => {
      if (!message?.includes("ChunkLoadError")) {
        return false;
      }

      try {
        const hasReloaded = sessionStorage.getItem(DEV_CHUNK_RELOAD_KEY) === "1";
        if (hasReloaded) {
          sessionStorage.removeItem(DEV_CHUNK_RELOAD_KEY);
          return false;
        }

        sessionStorage.setItem(DEV_CHUNK_RELOAD_KEY, "1");
      } catch {
        return false;
      }

      window.location.reload();
      return true;
    };

    const handleChunkRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message =
        typeof reason === "string"
          ? reason
          : reason instanceof Error
            ? reason.message
            : null;

      if (reloadOnChunkError(message)) {
        event.preventDefault();
      }
    };

    const handleChunkError = (event: ErrorEvent) => {
      const errorMessage =
        typeof event.message === "string" && event.message.length > 0
          ? event.message
          : event.error instanceof Error
            ? event.error.message
            : null;

      reloadOnChunkError(errorMessage);
    };

    window.addEventListener("unhandledrejection", handleChunkRejection);
    window.addEventListener("error", handleChunkError);

    return () => {
      window.clearTimeout(resetGuardTimeout);
      window.removeEventListener("unhandledrejection", handleChunkRejection);
      window.removeEventListener("error", handleChunkError);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
        return;
      }

      if (event.key === "Tab" && menuOpen) {
        const links = mobileDrawerRef.current?.querySelectorAll<HTMLElement>("a[href]");
        if (!links?.length) return;

        const first = links[0];
        const last = links[links.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) {
      mobileDrawerRef.current?.querySelector<HTMLElement>("a[href]")?.focus();
    }
  }, [menuOpen]);

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.01,
        rootMargin: "0px 0px 120px 0px",
      },
    );

    elements.forEach((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.top < window.innerHeight + 160) {
        element.classList.add("visible");
      } else {
        observer.observe(element);
      }
    });

    return () => observer.disconnect();
  }, [pathname]);

  const year = new Date().getFullYear();
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="site-header">
        <div className="header-inner">
          <Link className="brand-mark" data-cursor-hit href="/" onClick={closeMenu}>
            <Image
              src="/icons/icon-192.png"
              alt={siteConfig.name}
              width={30}
              height={30}
              className="brand-mark-img"
              priority
            />
            <span>
              {siteConfig.brandName.toUpperCase()}
              <span className="brand-dot">.</span>
 </span>
          </Link>

          <nav aria-label="Primary" className="desktop-nav">
            {navLinks.map((link) => (
              <Link
                className="nav-link"
                data-active={isActivePath(pathname, link.href)}
                data-cursor-hit
                href={link.href}
                key={link.href}
                onClick={closeMenu}
              >
                {link.label}
              </Link>
            ))}

            <a
              className="nav-link"
              data-cursor-hit
              href={siteConfig.mainSiteUrl}
              rel="noreferrer"
              target="_blank"
            >
              Main Site
            </a>

            <Link
              className="nav-button"
              data-cursor-hit
              href="/co-host"
              onClick={closeMenu}
            >
              Co-Host Event
            </Link>
          </nav>

          <button
            aria-controls="mobile-menu"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            className={`menu-toggle${menuOpen ? " open" : ""}`}
            data-cursor-hit
            onClick={() => setMenuOpen((open) => !open)}
            ref={menuToggleRef}
            type="button"
          >
            <span />
          </button>
        </div>
      </header>

      <div
        aria-hidden={!menuOpen}
        className={`mobile-drawer${menuOpen ? " open" : ""}`}
        id="mobile-menu"
        inert={!menuOpen}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
        ref={mobileDrawerRef}
      >
        <nav aria-label="Mobile" className="mobile-nav">
          {navLinks.map((link) => (
            <Link
              className="mobile-nav-link"
              data-active={isActivePath(pathname, link.href)}
              data-cursor-hit
              href={link.href}
              key={link.href}
              onClick={closeMenu}
            >
              {link.label}
            </Link>
          ))}

          <a
            className="mobile-nav-link"
            data-cursor-hit
            href={siteConfig.mainSiteUrl}
            rel="noreferrer"
            target="_blank"
            onClick={closeMenu}
          >
            {siteConfig.brandName} Main Site
          </a>

          <Link
            className="primary-button mobile-cta"
            data-cursor-hit
            href="/co-host"
            onClick={closeMenu}
          >
            Co-Host or Sponsor Event
          </Link>
        </nav>
      </div>

      {children}

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-grid">
            <div className="footer-brand-col">
              <Link className="footer-brand" data-cursor-hit href="/" onClick={closeMenu}>
                <Image
                  src="/icons/icon-192.png"
                  alt={siteConfig.name}
                  width={30}
                  height={30}
                  className="footer-brand-img"
                />
                <span className="footer-brand-name">
                  {siteConfig.brandName.toUpperCase()}
                  <span className="brand-dot">.</span>
 </span>
              </Link>

              <p className="footer-copy">
                Official portal for {siteConfig.brandName} hackathons, coding sprints, registrations,
                live judging leaderboards, and community challenges.
              </p>

              <div className="footer-socials" aria-label="Social channels">
                <a
                  href={siteConfig.instagramHref}
                  target="_blank"
                  rel="noreferrer"
                  className="footer-social-link"
                  data-cursor-hit
                  aria-label={`Follow ${siteConfig.brandName} on Instagram`}
                  title={`Instagram (@${siteConfig.instagramHandle})`}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                </a>

                <a
                  href={siteConfig.xHref}
                  target="_blank"
                  rel="noreferrer"
                  className="footer-social-link"
                  data-cursor-hit
                  aria-label={`Follow ${siteConfig.brandName} on X`}
                  title={`X (${siteConfig.x})`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>

                {siteConfig.whatsappHref && (
                  <a
                    href={siteConfig.whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="footer-social-link"
                    data-cursor-hit
                    aria-label={`Chat with ${siteConfig.brandName} on WhatsApp`}
                    title={`WhatsApp (${siteConfig.phone})`}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                    </svg>
                  </a>
                )}
              </div>
            </div>

            <div className="footer-col footer-col--services">
              <h2 className="footer-col-heading">Portal</h2>
              <ul className="footer-link-list">
                <li>
                  <Link className="footer-link" data-cursor-hit href="/">
                    All Events &amp; Hackathons
                  </Link>
                </li>
                <li>
                  <Link className="footer-link" data-cursor-hit href="/events">
                    Challenge Directory
                  </Link>
                </li>
                <li>
                  <Link className="footer-link" data-cursor-hit href="/#events-faq">
                    Events FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div className="footer-col footer-col--company">
              <h2 className="footer-col-heading">{siteConfig.brandName}</h2>
              <nav aria-label="Footer">
                <ul className="footer-link-list">
                  <li>
                    <a
                      className="footer-link"
                      data-cursor-hit
                      href={siteConfig.mainSiteUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Main Website
                    </a>
                  </li>
                  <li>
                    <a
                      className="footer-link"
                      data-cursor-hit
                      href={`${siteConfig.mainSiteUrl}/services`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Services &amp; Capabilities
                    </a>
                  </li>
                  <li>
                    <a
                      className="footer-link"
                      data-cursor-hit
                      href={`${siteConfig.mainSiteUrl}/about`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      About &amp; Methodology
                    </a>
                  </li>
                  <li>
                    <Link
                      className="footer-link"
                      data-cursor-hit
                      href="/co-host"
                    >
                      Sponsor or Co-Host
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>

            <div className="footer-col footer-col--contact">
              <h2 className="footer-col-heading">Contact</h2>
              <address className="footer-contact-list">
                <a
                  href={`mailto:${siteConfig.email}`}
                  className="footer-contact-item"
                  data-cursor-hit
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  <span>{siteConfig.email}</span>
                </a>

                <a
                  href={siteConfig.phoneHref}
                  className="footer-contact-item"
                  data-cursor-hit
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{siteConfig.phone}</span>
                </a>

                <a
                  href={siteConfig.mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="footer-contact-item footer-contact-address"
                  data-cursor-hit
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{siteConfig.address}</span>
                </a>
              </address>
            </div>
          </div>

          <div className="footer-bottom-row">
            <p className="footer-copyright">© {year} {siteConfig.brandName}. Open-source under MIT License.</p>
            <p className="footer-location-note">{siteConfig.name} · Hackathons &amp; Sprints Portal</p>
          </div>
        </div>
      </footer>

      <StickyContactDock />
    </div>
  );
}

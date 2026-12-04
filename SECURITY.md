# Security Policy

## Supported Versions

Security updates are applied to the latest `main` branch of this repository.

## Reporting a Vulnerability

If you discover a security vulnerability, **please do not open a public GitHub issue**.

Instead, report it privately to the maintainers:

- **Email:** Use the security contact configured in your deployment or open a private GitHub Security Advisory on the repository.
- **Details to include:**
  - A clear description of the vulnerability and potential impact.
  - Steps to reproduce or a minimal proof-of-concept.
  - Any affected files, endpoints, or configuration.

We aim to acknowledge reports within 48 hours and provide a remediation timeline once verified.

## Security Architecture & Hardening

This platform implements defense-in-depth across both the public portal (`apps/web`) and admin/evaluator portal (`apps/admin`):

- **Authentication & 2FA:** Admin sign-in uses bcrypt-hashed passwords, email-delivered 6-digit OTP verification, atomic attempt tracking, and persistent database-backed account lockouts.
- **Evaluator Sessions:** Temporary judge passcodes are scoped to a single event, time-bounded, revocable, and stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production).
- **Rate Limiting:** Registration, OTP dispatch, and evaluator authentication endpoints enforce sliding-window rate limits.
- **Upload Safety:** Image uploads reject SVG scripts, validate raster MIME types and magic-byte signatures, and enforce a 10 MB size cap.
- **HTTP Security Headers:** Both applications set `X-Content-Type-Options: nosniff`, `X-Frame-Options` (`DENY` on admin, `SAMEORIGIN` on web), `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy`.
- **Environment Hygiene:** Never commit `.env` files, database URIs, `NEXTAUTH_SECRET`, VAPID private keys, or Cloudflare R2 credentials.

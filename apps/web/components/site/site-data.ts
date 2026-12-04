export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");

export const MAIN_SITE_URL = (
  process.env.NEXT_PUBLIC_MAIN_SITE_URL || "https://example.com"
).replace(/\/$/, "");

export const SITE_LAST_MODIFIED = "2026-12-01";

const brandName = process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint";
const siteName = process.env.NEXT_PUBLIC_SITE_NAME || `${brandName} Portal`;
const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "events@example.com";
const contactPhone = process.env.NEXT_PUBLIC_CONTACT_PHONE || "+1 555 010 0199";
const rawPhoneDigits = contactPhone.replace(/[^+\d]/g, "");
const whatsappDigits = (process.env.NEXT_PUBLIC_WHATSAPP_CONTACT || "").replace(/\D/g, "");
const xHandle = process.env.NEXT_PUBLIC_X_HANDLE || "@gearsprint";
const xSlug = xHandle.replace(/^@/, "");
const instagramHandle = (process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE || "gearsprint").replace(/^@/, "");
const contactAddress = process.env.NEXT_PUBLIC_CONTACT_ADDRESS || "Global · Online & Hybrid";

export const siteConfig = {
  name: siteName,
  brandName,
  url: SITE_URL,
  mainSiteUrl: MAIN_SITE_URL,
  shortDescription:
    `Explore and register for software hackathons, coding sprints, challenges, and live evaluation results powered by ${brandName}.`,
  description:
    `${siteName} is an open-source portal for flagship software hackathons, AI & full-stack coding sprints, builder challenges, team registrations, judge evaluations, and published winner showcases.`,
  email: contactEmail,
  phone: contactPhone,
  phoneHref: rawPhoneDigits ? `tel:${rawPhoneDigits}` : `mailto:${contactEmail}`,
  whatsappHref: whatsappDigits ? `https://wa.me/${whatsappDigits}` : "",
  instagramHref: `https://www.instagram.com/${instagramHandle}`,
  instagramHandle,
  x: xHandle,
  xHref: `https://x.com/${xSlug}`,
  address: contactAddress,
  mapsHref: `https://maps.google.com/?q=${encodeURIComponent(contactAddress)}`,
  verificationToken: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
} as const;

export const navLinks = [
  { href: "/", label: "Events" },
  { href: "/#events-faq", label: "FAQ" },
] as const;

export const eventsFaqs = [
  {
    question: `What types of events and hackathons does ${brandName} host?`,
    answer:
      `${brandName} hosts, organizes, and co-creates flagship software hackathons, AI and full-stack coding sprints, student builder challenges, and systems architecture workshops focused on real-world production engineering.`,
  },
  {
    question: "Who can participate in these challenges and sprints?",
    answer:
      "Depending on the challenge track, registrations welcome engineering students, solo builders, startups, and multidisciplinary product teams in online, offline, and hybrid formats.",
  },
  {
    question: "How do team registration and live results work on this portal?",
    answer:
      "Each challenge page provides a dynamic registration form with track selection, verification rules, official schedules, prizes, and published round results or verified winner showcases once judging concludes.",
  },
  {
    question: `Can colleges or tech communities partner with ${brandName} to co-host an event?`,
    answer:
      "Yes. Universities, incubation cells, and developer communities can co-host events, configure custom rubrics, and run live jury evaluations through the platform.",
  },
] as const;

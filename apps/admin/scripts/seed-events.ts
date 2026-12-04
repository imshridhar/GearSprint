import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config();

import { connectDB, Event } from "@gearsprint/shared/models";
import { DEFAULT_FORM_CONFIG, DEFAULT_HACKATHON_TRACKS } from "@gearsprint/shared/constants";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("❌ MONGODB_URI is not set in .env");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await connectDB(uri);

  console.log("Seeding showcase events and hackathons...");

  const events = [
    {
      title: "AI Nexus & Full-Stack Systems Hackathon 2026",
      slug: "ai-nexus-full-stack-systems-2026",
      tagline: "48-Hour Deep-Tech Sprint: Build Agentic AI Systems, Scalable Web Platforms & Cloud Architectures",
      description:
        "Join the flagship engineering hackathon hosted by Events. Builders, systems architects, and full-stack engineers gather to prototype high-concurrency agentic workflows, resilient cloud backends, and modern cross-platform applications. Compete for ₹2,50,000 in cash prizes, cloud compute grants, and incubation access.",
      eventType: "hackathon",
      hostingType: "hosted_by",
      partnerName: "",
      mode: "hybrid",
      venue: "Events Innovation Hub, Bangalore & Virtual Online",
      startDate: new Date(Date.now() + 14 * 86400000),
      endDate: new Date(Date.now() + 16 * 86400000),
      registrationDeadline: new Date(Date.now() + 12 * 86400000),
      prizePool: "₹2,50,000 + Cloud Grants",
      maxParticipants: 200,
      registrationCount: 0,
      status: "upcoming",
      isFeatured: true,
      featuredOrder: 1,
      registrationType: "internal",
      formConfig: {
        ...DEFAULT_FORM_CONFIG,
        teamRegistration: {
          enabled: true,
          allowSolo: true,
          minTeamSize: 2,
          maxTeamSize: 4,
        },
        githubUrl: { enabled: true, required: true, label: "GitHub Profile URL" },
        linkedinUrl: { enabled: true, required: false, label: "LinkedIn Profile URL" },
        resumeUrl: { enabled: true, required: false, label: "Resume / CV Link" },
        trackPreference: {
          enabled: true,
          required: true,
          label: "Challenge Track",
          options: DEFAULT_HACKATHON_TRACKS,
        },
        projectIdea: {
          enabled: true,
          required: false,
          label: "Proposed Problem Statement & Architecture (Optional)",
        },
        tshirtSize: {
          enabled: true,
          required: false,
          label: "T-Shirt Size (for offline Bangalore participants)",
          options: ["S", "M", "L", "XL", "XXL"],
        },
      },
      schedule: [
        { time: "Day 1 · 09:00 AM IST", title: "Check-in & Problem Statements Drop", speaker: "Events Architecture Team", description: "Doors open at Bangalore HQ and Discord channels activate for remote participants." },
        { time: "Day 1 · 10:30 AM IST", title: "Hacking Begins", speaker: "All Teams", description: "48-hour build clock begins. Live mentor checkpoints." },
        { time: "Day 2 · 02:00 PM IST", title: "Mid-Sprint Mentorship & Architecture Review", speaker: "Industry Tech Leads", description: "1-on-1 guidance on scalability, API performance optimization, and agent design." },
        { time: "Day 3 · 10:00 AM IST", title: "Code Freeze & Pitch Demonstrations", speaker: "Finalists", description: "Top 10 teams demonstrate live code, deployed applications, and system architecture benchmarks." },
        { time: "Day 3 · 02:00 PM IST", title: "Award Ceremony & Incubation Grants", speaker: "Executive Jury", description: "Cash prizes, cloud credits, and pilot project contracts awarded." },
      ],
      prizes: [
        { title: "Grand Champion (1st Place)", amount: "₹1,25,000", description: "Cash prize + Events incubation & ₹1.5L AWS/GCP cloud grants", icon: "trophy" },
        { title: "1st Runner Up", amount: "₹75,000", description: "Cash prize + fast-track engineering interview & developer toolkit", icon: "award" },
        { title: "Best Deep-Tech / Systems Project", amount: "₹50,000", description: "Dedicated cloud compute & architecture sponsorship", icon: "cpu" },
      ],
      rules: [
        "All code, schemas, and application modules must be authored during the hackathon sprint.",
        "Teams of 1 to 4 members are permitted. Inter-college and inter-company teams are welcomed.",
        "Projects must include a working code repository and demonstrable execution.",
        "Adhere to open-source licensing ethics and the Events Community Code of Conduct.",
      ],
      faqs: [
        { question: "Is there any registration or entry fee?", answer: "No, participation in the hackathon is completely free of charge for all accepted developers." },
        { question: "Can I participate remotely if I am not in Bangalore?", answer: "Yes! The hackathon is hybrid. Remote teams participate via Discord, GitHub, and live streamed pitch sessions." },
        { question: "What tracks can we build for?", answer: "Tracks include AI & Autonomous Agents, Full-Stack Web & Mobile Apps, Web3, High-Concurrency Cloud Systems, and Open Innovation." },
      ],
    },
    {
      title: "High-Concurrency Cloud & Microservices Summit",
      slug: "high-concurrency-cloud-microservices-summit",
      tagline: "Mastering Zero-Downtime Observability, Event-Driven Architecture & Resilient APIs",
      description:
        "A hands-on technical masterclass powered by Events for senior developers and systems engineers. Discover how to architect systems handling 100,000+ RPS, configure real-time Kafka & Redis streaming pipelines, and manage distributed cloud nodes.",
      eventType: "workshop",
      hostingType: "powered_by",
      partnerName: "CloudScale Forum",
      mode: "online",
      venue: "Live Stream via Events Developer Broadcast",
      startDate: new Date(Date.now() + 25 * 86400000),
      endDate: new Date(Date.now() + 25 * 86400000 + 4 * 3600000),
      registrationDeadline: new Date(Date.now() + 24 * 86400000),
      prizePool: "₹50,000 in Benchmark Bounties",
      maxParticipants: 500,
      registrationCount: 0,
      status: "upcoming",
      isFeatured: false,
      featuredOrder: 2,
      registrationType: "internal",
      formConfig: {
        ...DEFAULT_FORM_CONFIG,
        teamRegistration: { enabled: false, allowSolo: true, minTeamSize: 1, maxTeamSize: 1 },
        githubUrl: { enabled: true, required: false, label: "GitHub Profile URL" },
        linkedinUrl: { enabled: true, required: false, label: "LinkedIn Profile URL" },
        resumeUrl: { enabled: false, required: false, label: "Resume" },
        trackPreference: { enabled: false, required: false, label: "Track" },
        projectIdea: { enabled: false, required: false, label: "Project Idea" },
        tshirtSize: { enabled: false, required: false, label: "T-Shirt Size" },
      },
      schedule: [
        { time: "06:00 PM IST", title: "Microservices Bottlenecks: Memory Leaks & Event Loop Freezes", speaker: "Events Performance Team" },
        { time: "07:15 PM IST", title: "Live Refactoring: Scaling Node.js & Go to 50k Concurrent Conns", speaker: "Principal Architect" },
        { time: "08:30 PM IST", title: "Interactive Q&A & Benchmark Challenge", speaker: "All Attendees" },
      ],
      prizes: [
        { title: "Optimization Bounty Winner", amount: "₹50,000", description: "Awarded to the participant who submits the most performant latency patch.", icon: "zap" },
      ],
      rules: [
        "Open to all developers with fundamental understanding of HTTP, databases, and async runtime.",
        "Live sandbox environments will be provisioned for participants.",
      ],
      faqs: [
        { question: "Will recordings be provided?", answer: "Yes, registered attendees will receive access to the full recording, code repositories, and benchmark test suites." },
      ],
    },
    {
      title: "Autonomous AI Agents & Full-Stack Product Sprint",
      slug: "autonomous-ai-full-stack-sprint",
      tagline: "Collaborative Software Build: Multi-Agent Workflows, Cross-Platform Apps & Real-Time Cloud APIs",
      description:
        "Organized in strategic collaboration with TechInnovate Foundation. Join a 36-hour sprint where product engineers and software architects collaborate on autonomous AI workflows, high-throughput cloud APIs, and cross-platform web and mobile applications.",
      eventType: "hackathon",
      hostingType: "collaboration",
      partnerName: "TechInnovate Foundation",
      mode: "in_person",
      venue: "Maker Space Tech Park, Bangalore",
      startDate: new Date(Date.now() + 40 * 86400000),
      endDate: new Date(Date.now() + 42 * 86400000),
      registrationDeadline: new Date(Date.now() + 35 * 86400000),
      prizePool: "₹1,50,000 + Cloud Credits",
      maxParticipants: 100,
      registrationCount: 0,
      status: "upcoming",
      isFeatured: true,
      featuredOrder: 3,
      registrationType: "internal",
      formConfig: {
        ...DEFAULT_FORM_CONFIG,
        teamRegistration: { enabled: true, allowSolo: true, minTeamSize: 2, maxTeamSize: 3 },
        githubUrl: { enabled: true, required: true, label: "GitHub / Portfolio Link" },
        linkedinUrl: { enabled: true, required: false, label: "LinkedIn Profile URL" },
        resumeUrl: { enabled: false, required: false, label: "Resume" },
        trackPreference: {
          enabled: true,
          required: true,
          label: "Engineering Focus Area",
          options: ["Autonomous AI Agents & Orchestration", "Cross-Platform Web & Mobile Apps", "High-Throughput Cloud APIs & Streaming", "B2B SaaS & Developer Tooling"],
        },
        projectIdea: { enabled: true, required: true, label: "Software Architecture Synopsis" },
        tshirtSize: { enabled: true, required: true, label: "T-Shirt Size (for event swag)", options: ["S", "M", "L", "XL", "XXL"] },
      },
      schedule: [
        { time: "Day 1 · 10:00 AM", title: "Cloud Sandbox & API Key Provisioning", speaker: "TechInnovate Mentors" },
        { time: "Day 1 · 12:00 PM", title: "Architecture Blueprint & Rapid Prototyping", speaker: "Participant Teams" },
        { time: "Day 2 · 04:00 PM", title: "Live Product Demos & Load Testing Arena", speaker: "Live Demonstration" },
      ],
      prizes: [
        { title: "Best Autonomous Product", amount: "₹1,00,000", description: "Cash prize + cloud compute credits & workspace grants", icon: "cpu" },
        { title: "Best Systems Architecture", amount: "₹50,000", description: "Cash prize + developer tooling licenses", icon: "award" },
      ],
      rules: [
        "Cloud sandboxes and API credits will be provided at the Bangalore venue.",
        "Teams may use any open-source frameworks, databases, and LLM SDKs.",
      ],
      faqs: [
        { question: "What should I bring to the sprint?", answer: "Bring your laptop, charger, and preferred development setup. Cloud credits, API sandboxes, and workspace amenities are provided." },
      ],
    },
  ];

  for (const ev of events) {
    await Event.updateOne(
      { slug: ev.slug },
      { $set: ev },
      { upsert: true },
    );
    console.log(`✓ Seeded event: ${ev.title} (${ev.hostingType})`);
  }

  console.log("✅ All events successfully seeded!");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Seeding failed:", err);
  process.exit(1);
});

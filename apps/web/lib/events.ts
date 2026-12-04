import { connectDB, Event } from "@gearsprint/shared/models";

export async function getInitialEvents() {
  const uri = process.env.MONGODB_URI;
  if (uri) {
    try {
      await connectDB(uri);
      const dbEvents = await Event.find({
        status: { $ne: "draft" },
        isVisible: { $ne: false },
      })
        .setOptions({ strictQuery: false })
        .select(
          "-schedule -prizes -rules -faqs -evaluationConfig -winners.images -winners.projectDescription -winners.members",
        )
        .sort({ isFeatured: -1, startDate: 1, createdAt: -1 })
        .limit(48)
        .maxTimeMS(4000)
        .lean();

      const visibleEvents = (dbEvents || []).filter(
        (ev) => (ev as { isVisible?: boolean }).isVisible !== false,
      );

      if (visibleEvents.length > 0) {
        return JSON.parse(JSON.stringify(visibleEvents));
      }
    } catch (e) {
      console.warn("Could not load initial events from DB:", e);
    }
  }
  return [];
}

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ActivityDashboard } from "@/components/activity-dashboard";

export const metadata = {
  title: "Activity Audit Log | GearSprint Admin",
};

export default async function ActivityPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return <ActivityDashboard />;
}

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AdminsDashboard } from "../../components/admins-dashboard";

export const metadata = {
  title: "Admin Team Management | GearSprint Admin",
};

export default async function AdminsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "superadmin") {
    redirect("/events");
  }

  return <AdminsDashboard session={session} />;
}

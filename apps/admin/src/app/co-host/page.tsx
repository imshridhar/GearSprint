import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { CoHostDashboard } from "@/components/co-host-dashboard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Co-Host Inquiries | GearSprint Admin",
};

export default async function CoHostAdminPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return <CoHostDashboard />;
}

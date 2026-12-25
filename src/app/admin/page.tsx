import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin";
import AdminDashboard from "./ui";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) redirect("/dashboard/home");
  return <AdminDashboard adminName={session.user.name} />;
}

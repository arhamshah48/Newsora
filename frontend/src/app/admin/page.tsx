import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { currentUser } from "@/server/auth";
import { isAdminEmail } from "@/server/entitlements";
import AdminConsole from "@/components/admin/AdminConsole";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Only admins (ADMIN_EMAILS) see this page; for anyone else it doesn't exist. */
export default async function AdminPage() {
  const user = await currentUser();
  if (!user || !isAdminEmail(user.email)) notFound();
  return <AdminConsole me={user.email ?? ""} />;
}

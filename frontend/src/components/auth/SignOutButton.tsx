"use client";

import { useAuth } from "@/lib/officeStore";

export default function SignOutButton() {
  const { logout } = useAuth();
  return <button className="btn" onClick={() => logout.mutate()} disabled={logout.isPending}>Sign out</button>;
}

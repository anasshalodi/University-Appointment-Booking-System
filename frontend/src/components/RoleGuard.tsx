"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { homeFor, useAuth } from "@/context/AuthContext";
import type { Role } from "@/types";

/** Client-side route protection. The real enforcement stays on the server (RBAC, 401/403). */
export default function RoleGuard({ allow, children }: { allow: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (!allow.includes(user.role)) router.replace(homeFor(user.role));
  }, [user, loading, allow, router]);

  if (loading || !user || !allow.includes(user.role)) return <p className="state">Loading…</p>;
  return <>{children}</>;
}

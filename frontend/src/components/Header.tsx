"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import type { Role } from "@/types";

const LINKS: Record<Role, { href: string; label: string }[]> = {
  Student: [
    { href: "/staff", label: "Find staff" },
    { href: "/appointments", label: "My appointments" },
    { href: "/notifications", label: "Notifications" },
  ],
  "Academic Staff": [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/dashboard/appointments", label: "Appointments" },
    { href: "/dashboard/availability", label: "Availability" },
    { href: "/notifications", label: "Notifications" },
  ],
  Administrator: [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/staff", label: "Staff information" },
    { href: "/admin/permissions", label: "Permissions" },
    { href: "/admin/settings", label: "Settings" },
  ],
};

export default function Header() {
  const { user, logout } = useAuth();
  const { unread } = useNotifications();
  const pathname = usePathname();
  return (
    <header className="topbar">
      <strong>UABS</strong>
      {user && (
        <nav className="nav" aria-label="Main">
          {LINKS[user.role].map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              {label}
              {href === "/notifications" && unread > 0 && (
                <span className="count" aria-label={`${unread} unread`}>{unread}</span>
              )}
            </Link>
          ))}
        </nav>
      )}
      <span className="muted">{user?.full_name} · {user?.role}</span>
      <button className="btn btn-quiet" onClick={logout}>Log out</button>
    </header>
  );
}

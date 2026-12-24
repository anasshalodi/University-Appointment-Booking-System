"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import { adminService, staffService } from "@/lib/api/services";
import { errorText } from "@/lib/format";
import type { Account, Staff } from "@/types";

function AdminDashboard() {
  const [data, setData] = useState<{ users: Account[]; staff: Staff[] } | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([adminService.users(), staffService.list()])
      .then(([users, staff]) => setData({ users, staff }))
      .catch((err) => setError(errorText(err, "Couldn't load the dashboard.")));
  }, []);

  const users = data?.users ?? [];
  const count = (role: string) => users.filter((u) => u.role.name === role).length;
  const withProfile = new Set(data?.staff.map((s) => s.staff_id));
  const missing = users.filter((u) => u.role.name === "Academic Staff" && u.isActive && !withProfile.has(u.id)).length;

  return (
    <>
      <Header />
      <main className="page">
        <h1>Admin dashboard</h1>
        {error && <p className="alert" role="alert">{error}</p>}
        {!error && !data && <p className="state">Loading…</p>}
        {data && (
          <>
            {missing > 0 && (
              <p className="notice">
                {missing === 1 ? "1 staff member has" : `${missing} staff members have`} no department or office yet, so
                students can&apos;t find them. <Link href="/admin/staff">Add staff information</Link>
              </p>
            )}
            <div className="stats">
              <Link className="stat" href="/admin/users"><strong>{count("Student")}</strong>Students</Link>
              <Link className="stat" href="/admin/users"><strong>{count("Academic Staff")}</strong>Academic staff</Link>
              <Link className="stat" href="/admin/users"><strong>{count("Administrator")}</strong>Administrators</Link>
              <Link className="stat" href="/admin/users"><strong>{users.filter((u) => !u.isActive).length}</strong>Disabled accounts</Link>
            </div>
            <h2>Manage</h2>
            <ul className="list">
              <li className="row">
                <div><strong>Users</strong><div className="muted">Create accounts, assign roles, and disable or delete access.</div></div>
                <Link className="btn btn-quiet" href="/admin/users">Open</Link>
              </li>
              <li className="row">
                <div><strong>Staff information</strong><div className="muted">Set each staff member&apos;s department and office.</div></div>
                <Link className="btn btn-quiet" href="/admin/staff">Open</Link>
              </li>
              <li className="row">
                <div><strong>Permissions</strong><div className="muted">Turn features on or off for students and staff.</div></div>
                <Link className="btn btn-quiet" href="/admin/permissions">Open</Link>
              </li>
              <li className="row">
                <div><strong>Settings</strong><div className="muted">Set the appointment length and how far ahead students can book.</div></div>
                <Link className="btn btn-quiet" href="/admin/settings">Open</Link>
              </li>
            </ul>
          </>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Administrator"]}>
      <AdminDashboard />
    </RoleGuard>
  );
}

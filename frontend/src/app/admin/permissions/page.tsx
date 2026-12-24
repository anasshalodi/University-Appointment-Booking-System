"use client";
import { useEffect, useState } from "react";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import { adminService } from "@/lib/api/services";
import { errorText } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Permission, Role } from "@/types";

const ROLES: { name: Role; title: string }[] = [
  { name: "Student", title: "Students can" },
  { name: "Academic Staff", title: "Academic staff can" },
  { name: "Administrator", title: "Administrators can" },
];

function PermissionsView() {
  const [permissions, setPermissions] = useState<Permission[] | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminService.permissions().then(setPermissions)
      .catch((err) => setError(errorText(err, "Couldn't load the permissions.")));
  }, []);

  async function toggle(permission: Permission, roleId: number, allow: boolean) {
    const ids = permissions!
      .filter((p) => (p.id === permission.id ? allow : p.roles.some((r) => r.id === roleId && r.allowed)))
      .map((p) => p.id);
    setSaving(true);
    try {
      setPermissions(await adminService.setPermissions(roleId, ids));
      toast.success("Permissions saved.");
    } catch (err) {
      toast.error(errorText(err, "Couldn't save this change."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Header />
      <main className="page">
        <h1>Permissions</h1>
        <p className="muted">
          Choose what each role can do. Changes apply right away. To change someone&apos;s role, use the Users page.
        </p>
        {error && <p className="alert" role="alert">{error}</p>}
        {!error && !permissions && <p className="state">Loading permissions…</p>}

        {permissions && ROLES.map(({ name, title }) => (
          <section key={name}>
            <h2>{title}</h2>
            {name === "Administrator" && <p className="muted">Always on, so nobody can be locked out of the system.</p>}
            <ul className="list">
              {permissions.map((p) => {
                const role = p.roles.find((r) => r.name === name);
                return role && (
                  <li key={p.id} className="row">
                    <label className="check">
                      <input type="checkbox" checked={role.allowed} disabled={saving || name === "Administrator"}
                             onChange={(e) => toggle(p, role.id, e.target.checked)} />
                      {p.description}
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Administrator"]}>
      <PermissionsView />
    </RoleGuard>
  );
}

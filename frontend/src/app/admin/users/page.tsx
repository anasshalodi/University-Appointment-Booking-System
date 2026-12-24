"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import ConfirmButton from "@/components/ConfirmButton";
import { useAuth } from "@/context/AuthContext";
import { adminService } from "@/lib/api/services";
import { errorText } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Account, RoleRecord } from "@/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface UserFormProps {
  initial?: Account;
  isSelf?: boolean;
  roles: RoleRecord[];
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

function UserForm({ initial, isSelf, roles, onSaved, onCancel }: UserFormProps) {
  const [fullName, setFullName] = useState(initial?.fullName ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState(initial?.role.id ?? roles.find((r) => r.name === "Student")?.id ?? 0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = fullName.trim();
    const mail = email.trim();
    if (name.length < 2) return setError("Enter the person's full name.");
    if (!EMAIL_RE.test(mail)) return setError("Enter a valid email, like name@university.edu.");
    if (!initial && password.length < 8) return setError("The password needs at least 8 characters.");
    setSaving(true);
    setError(null);
    try {
      if (!initial) {
        await adminService.createUser({ fullName: name, email: mail, password, roleId });
      } else {
        if (name !== initial.fullName || mail !== initial.email) {
          await adminService.updateUser(initial.id, { fullName: name, email: mail });
        }
        if (roleId !== initial.role.id) await adminService.changeRole(initial.id, roleId);
      }
      toast.success(initial ? "Account updated." : "Account created.");
      await onSaved();
    } catch (err) {
      setError(errorText(err, "Couldn't save this account."));
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate aria-label={initial ? `Edit ${initial.fullName}` : "Add user"}>
      <label>Full name<input value={fullName} maxLength={160} onChange={(e) => setFullName(e.target.value)} /></label>
      <label>Email<input type="email" value={email} maxLength={254} autoComplete="off" onChange={(e) => setEmail(e.target.value)} /></label>
      {!initial && (
        <label>Temporary password
          <input type="password" value={password} maxLength={72} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
        </label>
      )}
      <label>Role
        <select value={roleId} disabled={isSelf} onChange={(e) => setRoleId(Number(e.target.value))}>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      <div className="form-actions">
        <button className="btn" disabled={saving}>{saving ? "Saving…" : initial ? "Save" : "Create account"}</button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>Close</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}

function UsersView() {
  const { user } = useAuth();
  const [users, setUsers] = useState<Account[] | null>(null); // null = loading
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [open, setOpen] = useState<number | "new" | null>(null); // which form is open

  const load = useCallback(async () => {
    try {
      const [u, r] = await Promise.all([adminService.users(), adminService.roles()]);
      setUsers(u);
      setRoles(r);
      setError(null);
    } catch (err) {
      setError(errorText(err, "Couldn't load the accounts."));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saved = async () => { setOpen(null); await load(); };

  async function run(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      toast.success(done);
    } catch (err) {
      toast.error(errorText(err, "Couldn't update this account."));
    }
    await load();
  }

  const q = query.trim().toLowerCase();
  const shown = (users ?? []).filter(
    (u) => (!roleFilter || u.role.name === roleFilter) && `${u.fullName} ${u.email}`.toLowerCase().includes(q)
  );

  return (
    <>
      <Header />
      <main className="page">
        <div className="heading">
          <h1>Users</h1>
          {users && open !== "new" && <button className="btn" onClick={() => setOpen("new")}>Add user</button>}
        </div>
        {error && <p className="alert" role="alert">{error}</p>}
        {!error && !users && <p className="state">Loading accounts…</p>}

        {users && (
          <>
            {open === "new" && <UserForm roles={roles} onSaved={saved} onCancel={() => setOpen(null)} />}
            <div className="filters">
              <input type="search" placeholder="Search by name or email" aria-label="Search users"
                     value={query} onChange={(e) => setQuery(e.target.value)} />
              <select aria-label="Filter by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="">All roles</option>
                {roles.map((r) => <option key={r.id}>{r.name}</option>)}
              </select>
            </div>
            {shown.length === 0 ? <p className="state">No accounts match your search.</p> : (
              <ul className="list">
                {shown.map((u) => {
                  const isSelf = u.id === user?.user_id;
                  return (
                    <li key={u.id} className="row">
                      {open === u.id ? (
                        <UserForm initial={u} isSelf={isSelf} roles={roles} onSaved={saved} onCancel={() => setOpen(null)} />
                      ) : (
                        <>
                          <div>
                            <strong>{u.fullName}</strong>{isSelf && <span className="muted"> (you)</span>}
                            <div className="muted">{u.email} · {u.role.name}</div>
                          </div>
                          <div className="row-actions">
                            {!u.isActive && <span className="badge badge-cancelled">Disabled</span>}
                            <button className="btn btn-quiet" onClick={() => setOpen(u.id)}>Edit</button>
                            {!isSelf && (
                              <>
                                {u.isActive ? (
                                  <ConfirmButton label="Disable" confirmLabel="Yes, disable" busyLabel="Disabling…" keepLabel="Keep active"
                                                 onConfirm={() => run(() => adminService.setActive(u.id, false), "Account disabled.")} />
                                ) : (
                                  <button className="btn btn-quiet"
                                          onClick={() => run(() => adminService.setActive(u.id, true), "Account enabled.")}>
                                    Enable
                                  </button>
                                )}
                                <ConfirmButton label="Delete" confirmLabel="Yes, delete" busyLabel="Deleting…"
                                               onConfirm={() => run(() => adminService.removeUser(u.id), "Account deleted.")} />
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Administrator"]}>
      <UsersView />
    </RoleGuard>
  );
}

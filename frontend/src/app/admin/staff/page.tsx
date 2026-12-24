"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import ConfirmButton from "@/components/ConfirmButton";
import { adminService, staffService } from "@/lib/api/services";
import { errorText } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Account, Staff } from "@/types";

interface ProfileFormProps {
  staffId: number;
  name: string;
  initial?: Staff;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

function ProfileForm({ staffId, name, initial, onSaved, onCancel }: ProfileFormProps) {
  const [department, setDepartment] = useState(initial?.department ?? "");
  const [office, setOffice] = useState(initial?.office_location ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { department: department.trim(), office_location: office.trim() };
    if (!body.department || !body.office_location) return setError("Enter both a department and an office.");
    setSaving(true);
    setError(null);
    try {
      await (initial ? adminService.updateStaffProfile(staffId, body) : adminService.createStaffProfile(staffId, body));
      toast.success("Staff information saved.");
      await onSaved();
    } catch (err) {
      setError(errorText(err, "Couldn't save this information."));
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate aria-label={`Staff information for ${name}`}>
      <strong className="form-title">{name}</strong>
      <label>Department<input value={department} maxLength={120} onChange={(e) => setDepartment(e.target.value)} /></label>
      <label>Office<input value={office} maxLength={120} onChange={(e) => setOffice(e.target.value)} /></label>
      <div className="form-actions">
        <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>Close</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}

function StaffInformation() {
  const [data, setData] = useState<{ staff: Staff[]; missing: Account[] } | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [staff, users] = await Promise.all([staffService.list(), adminService.users()]);
      const known = new Set(staff.map((s) => s.staff_id));
      setData({
        staff,
        missing: users.filter((u) => u.role.name === "Academic Staff" && u.isActive && !known.has(u.id)),
      });
      setError(null);
    } catch (err) {
      setError(errorText(err, "Couldn't load staff information."));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saved = async () => { setEditing(null); await load(); };

  async function remove(id: number) {
    try {
      await adminService.removeStaffProfile(id);
      toast.success("Staff information deleted.");
    } catch (err) {
      toast.error(errorText(err, "Couldn't delete this information."));
    }
    await load();
  }

  return (
    <>
      <Header />
      <main className="page">
        <h1>Staff information</h1>
        <p className="muted">
          To add a new staff member, first <Link href="/admin/users">create an account</Link> with the Academic Staff role.
          Disabled accounts aren&apos;t listed here.
        </p>
        {error && <p className="alert" role="alert">{error}</p>}
        {!error && !data && <p className="state">Loading staff…</p>}

        {data && (
          <>
            {data.missing.length > 0 && (
              <>
                <h2>Missing information</h2>
                <ul className="list">
                  {data.missing.map((u) => (
                    <li key={u.id} className="row">
                      {editing === u.id ? (
                        <ProfileForm staffId={u.id} name={u.fullName} onSaved={saved} onCancel={() => setEditing(null)} />
                      ) : (
                        <>
                          <div><strong>{u.fullName}</strong><div className="muted">Students can&apos;t find this person yet.</div></div>
                          <button className="btn btn-quiet" onClick={() => setEditing(u.id)}>Add information</button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}

            <h2>Staff directory</h2>
            {data.staff.length === 0 ? <p className="state">No staff in the directory yet.</p> : (
              <ul className="list">
                {data.staff.map((s) => (
                  <li key={s.staff_id} className="row">
                    {editing === s.staff_id ? (
                      <ProfileForm staffId={s.staff_id} name={s.full_name} initial={s} onSaved={saved} onCancel={() => setEditing(null)} />
                    ) : (
                      <>
                        <div><strong>{s.full_name}</strong><div className="muted">{s.department} · {s.office_location}</div></div>
                        <div className="row-actions">
                          <button className="btn btn-quiet" onClick={() => setEditing(s.staff_id)}>Edit</button>
                          <ConfirmButton label="Delete" confirmLabel="Yes, delete info and schedule" busyLabel="Deleting…"
                                         onConfirm={() => remove(s.staff_id)} />
                        </div>
                      </>
                    )}
                  </li>
                ))}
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
      <StaffInformation />
    </RoleGuard>
  );
}

"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import StatusBadge from "@/components/StatusBadge";
import { appointmentService, staffService } from "@/lib/api/services";
import { formatDay, formatTime } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Appointment, Staff } from "@/types";

const isActive = (a: Appointment) => a.status === "Pending" || a.status === "Accepted";

function MyAppointments() {
  const [items, setItems] = useState<Appointment[] | null>(null); // null = loading
  const [staff, setStaff] = useState<Staff[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [mine, allStaff] = await Promise.all([
        appointmentService.mine(),
        staffService.list().catch(() => [] as Staff[]), // names are nice-to-have
      ]);
      setItems(mine);
      setStaff(allStaff);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load your appointments.");
      setItems([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const staffName = useMemo(() => {
    const map = new Map(staff.map((s) => [s.staff_id, s.full_name]));
    return (id: number) => map.get(id) ?? `Staff member #${id}`;
  }, [staff]);

  const { active, history } = useMemo(() => {
    const sorted = [...(items ?? [])].sort((a, b) => a.start_datetime.localeCompare(b.start_datetime));
    return { active: sorted.filter(isActive), history: sorted.filter((a) => !isActive(a)).reverse() };
  }, [items]);

  async function cancel(id: number) {
    setCancellingId(id);
    try {
      const updated = await appointmentService.cancel(id);
      setItems((prev) => prev?.map((a) => (a.appointment_id === id ? { ...a, status: updated.status ?? "Cancelled" } : a)) ?? null);
      toast.success("Appointment cancelled. The staff member has been notified.");
      setConfirmId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't cancel this appointment.");
      setConfirmId(null);
      await load(); // status may have changed on the server
    } finally {
      setCancellingId(null);
    }
  }

  const row = (a: Appointment, canCancel: boolean) => (
    <li key={a.appointment_id} className="row">
      <div>
        <strong>{staffName(a.staff_id)}</strong>
        <div className="muted">
          {formatDay(a.start_datetime)} · {formatTime(a.start_datetime)} – {formatTime(a.end_datetime)}
        </div>
      </div>
      <div className="row-actions">
        <StatusBadge status={a.status} />
        {canCancel && confirmId !== a.appointment_id && (
          <button className="btn btn-quiet" onClick={() => setConfirmId(a.appointment_id)}>Cancel</button>
        )}
        {canCancel && confirmId === a.appointment_id && (
          <>
            <button className="btn btn-danger" onClick={() => cancel(a.appointment_id)} disabled={cancellingId === a.appointment_id}>
              {cancellingId === a.appointment_id ? "Cancelling…" : "Yes, cancel"}
            </button>
            <button className="btn btn-quiet" onClick={() => setConfirmId(null)} disabled={cancellingId === a.appointment_id}>
              Keep it
            </button>
          </>
        )}
      </div>
    </li>
  );

  return (
    <>
      <Header />
      <main className="page">
        <h1>My appointments</h1>

        {error && <p className="alert" role="alert">{error}</p>}
        {!error && items === null && <p className="state">Loading your appointments…</p>}

        {items && !error && items.length === 0 && (
          <p className="state">
            You have no appointments yet. <Link href="/staff">Find a staff member</Link> to book one.
          </p>
        )}

        {active.length > 0 && (<><h2>Upcoming & pending</h2><ul className="list">{active.map((a) => row(a, true))}</ul></>)}
        {history.length > 0 && (<><h2>History</h2><ul className="list">{history.map((a) => row(a, false))}</ul></>)}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Student"]}>
      <MyAppointments />
    </RoleGuard>
  );
}

"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import StatusBadge from "@/components/StatusBadge";
import ConfirmButton from "@/components/ConfirmButton";
import { appointmentService } from "@/lib/api/services";
import { studentLabel } from "@/lib/appointments";
import { errorText, formatRange } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Appointment } from "@/types";

function StaffAppointments() {
  const [items, setItems] = useState<Appointment[] | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await appointmentService.requests());
      setError(null);
    } catch (err) {
      setError(errorText(err, "Couldn't load your appointments."));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Appointments whose time has passed can no longer be acted on, so they move to history.
  const { pending, scheduled, history } = useMemo(() => {
    const now = Date.now();
    const sorted = [...(items ?? [])].sort((a, b) => Date.parse(a.start_datetime) - Date.parse(b.start_datetime));
    const open = (a: Appointment, status: string) => a.status === status && Date.parse(a.start_datetime) > now;
    return {
      pending: sorted.filter((a) => open(a, "Pending")),
      scheduled: sorted.filter((a) => open(a, "Accepted")),
      history: sorted.filter((a) => !open(a, "Pending") && !open(a, "Accepted")).reverse(),
    };
  }, [items]);

  async function change(a: Appointment, action: (id: number) => Promise<Appointment>, done: string) {
    setBusyId(a.appointment_id);
    try {
      await action(a.appointment_id);
      toast.success(done);
    } catch (err) {
      toast.error(errorText(err, "Couldn't update this appointment."));
    } finally {
      await load(); // the status may also have changed on the server
      setBusyId(null);
    }
  }

  const row = (a: Appointment, actions?: React.ReactNode) => (
    <li key={a.appointment_id} className="row">
      <div>
        <strong>{studentLabel(a)}</strong>
        <div className="muted">{formatRange(a.start_datetime, a.end_datetime)}</div>
      </div>
      <div className="row-actions">
        <StatusBadge status={a.status} />
        {actions}
      </div>
    </li>
  );

  return (
    <>
      <Header />
      <main className="page">
        <h1>Appointments</h1>
        {error && <p className="alert" role="alert">{error}</p>}
        {!error && items === null && <p className="state">Loading appointments…</p>}

        {items && (
          <>
            <h2>Requests waiting for you</h2>
            {pending.length === 0 ? (
              <p className="state">No pending requests.</p>
            ) : (
              <ul className="list">
                {pending.map((a) => row(a, (
                  <>
                    <button className="btn" disabled={busyId === a.appointment_id}
                            onClick={() => change(a, appointmentService.accept, "Appointment accepted.")}>
                      Accept
                    </button>
                    <ConfirmButton label="Reject" confirmLabel="Yes, reject" busyLabel="Rejecting…"
                                   onConfirm={() => change(a, appointmentService.reject, "Request rejected.")} />
                  </>
                )))}
              </ul>
            )}

            <h2>Scheduled</h2>
            {scheduled.length === 0 ? (
              <p className="state">No scheduled appointments.</p>
            ) : (
              <ul className="list">
                {scheduled.map((a) => row(a, (
                  <ConfirmButton label="Cancel" confirmLabel="Yes, cancel" busyLabel="Cancelling…"
                                 onConfirm={() => change(a, appointmentService.cancel, "Appointment cancelled.")} />
                )))}
              </ul>
            )}

            {history.length > 0 && (<><h2>History</h2><ul className="list">{history.map((a) => row(a))}</ul></>)}
          </>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Academic Staff"]}>
      <StaffAppointments />
    </RoleGuard>
  );
}

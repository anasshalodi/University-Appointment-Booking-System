"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import ConfirmButton from "@/components/ConfirmButton";
import { ApiError } from "@/lib/api/client";
import { scheduleService } from "@/lib/api/services";
import { errorText, formatClock, formatRange, toLocalInput } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { DayOfWeek, Schedule, UnavailablePeriod, WorkingHour } from "@/types";

const DAYS: DayOfWeek[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface FormProps<T> {
  initial?: T;
  onSaved: () => Promise<void>;
  onCancel?: () => void;
}

function HoursForm({ initial, onSaved, onCancel }: FormProps<WorkingHour>) {
  const [day, setDay] = useState<DayOfWeek>(initial?.day_of_week ?? "Sunday");
  const [start, setStart] = useState(initial?.start_time.slice(0, 5) ?? "09:00");
  const [end, setEnd] = useState(initial?.end_time.slice(0, 5) ?? "15:00");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!start || !end) return setError("Enter a start and end time.");
    if (start >= end) return setError("The end time must be after the start time.");
    setSaving(true);
    setError(null);
    try {
      const body = { day_of_week: day, start_time: start, end_time: end };
      await (initial ? scheduleService.updateHours(initial.id, body) : scheduleService.addHours(body));
      toast.success("Working hours saved.");
      await onSaved();
    } catch (err) {
      setError(errorText(err, "Couldn't save these hours."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate aria-label={initial ? "Edit working hours" : "Add working hours"}>
      <label>Day
        <select value={day} onChange={(e) => setDay(e.target.value as DayOfWeek)}>
          {DAYS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      <label>From<input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label>To<input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      <div className="form-actions">
        <button className="btn" disabled={saving}>{saving ? "Saving…" : initial ? "Save" : "Add hours"}</button>
        {onCancel && <button type="button" className="btn btn-quiet" onClick={onCancel}>Close</button>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}

function PeriodForm({ initial, onSaved, onCancel }: FormProps<UnavailablePeriod>) {
  const [start, setStart] = useState(initial ? toLocalInput(initial.start_datetime) : "");
  const [end, setEnd] = useState(initial ? toLocalInput(initial.end_datetime) : "");
  const [reason, setReason] = useState(initial?.reason ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!start || !end) return setError("Enter a start and end date and time.");
    if (start >= end) return setError("The end must be after the start.");
    setSaving(true);
    setError(null);
    try {
      // No offset is sent: the backend reads these as campus time.
      const body = { start_datetime: `${start}:00`, end_datetime: `${end}:00`, reason: reason.trim() };
      await (initial ? scheduleService.updatePeriod(initial.id, body) : scheduleService.addPeriod(body));
      toast.success("Unavailable period saved.");
      if (!initial) { setStart(""); setEnd(""); setReason(""); }
      await onSaved();
    } catch (err) {
      setError(errorText(err, "Couldn't save this period."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate aria-label={initial ? "Edit unavailable period" : "Add unavailable period"}>
      <label>From<input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label>To<input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      <label>Reason
        <input value={reason} maxLength={180} placeholder="Lecture, break, meeting…" onChange={(e) => setReason(e.target.value)} />
      </label>
      <div className="form-actions">
        <button className="btn" disabled={saving}>{saving ? "Saving…" : initial ? "Save" : "Add period"}</button>
        {onCancel && <button type="button" className="btn btn-quiet" onClick={onCancel}>Close</button>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}

function Availability() {
  const [schedule, setSchedule] = useState<Schedule | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // "h3" = hours 3, "p5" = period 5

  const load = useCallback(async () => {
    try {
      setSchedule(await scheduleService.mine());
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "Your staff profile isn't set up yet. Ask an administrator to add your department and office."
          : errorText(err, "Couldn't load your schedule.")
      );
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saved = async () => { setEditing(null); await load(); };

  async function remove(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      toast.success(done);
    } catch (err) {
      toast.error(errorText(err, "Couldn't delete this."));
    }
    await load();
  }

  const hours = [...(schedule?.working_hours ?? [])].sort(
    (a, b) => DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week) || a.start_time.localeCompare(b.start_time)
  );
  const periods = (schedule?.unavailable_periods ?? []).filter((p) => Date.parse(p.end_datetime) > Date.now());

  return (
    <>
      <Header />
      <main className="page">
        <h1>Availability</h1>
        <p className="muted">Students can book 30-minute slots inside your working hours. All times are campus time.</p>
        {error && <p className="alert" role="alert">{error}</p>}
        {!error && !schedule && <p className="state">Loading your schedule…</p>}

        {schedule && !error && (
          <>
            <h2>Weekly working hours</h2>
            <HoursForm onSaved={load} />
            {hours.length === 0 ? <p className="state">No working hours yet.</p> : (
              <ul className="list">
                {hours.map((h) => (
                  <li key={h.id} className="row">
                    {editing === `h${h.id}` ? (
                      <HoursForm initial={h} onSaved={saved} onCancel={() => setEditing(null)} />
                    ) : (
                      <>
                        <div>
                          <strong>{h.day_of_week}</strong>
                          <div className="muted">{formatClock(h.start_time)} – {formatClock(h.end_time)}</div>
                        </div>
                        <div className="row-actions">
                          <button className="btn btn-quiet" onClick={() => setEditing(`h${h.id}`)}>Edit</button>
                          <ConfirmButton label="Delete" confirmLabel="Yes, delete" busyLabel="Deleting…"
                                         onConfirm={() => remove(() => scheduleService.removeHours(h.id), "Working hours deleted.")} />
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <h2>Unavailable periods</h2>
            <p className="muted">Block lectures, breaks and meetings. This doesn&apos;t cancel appointments you already have.</p>
            <PeriodForm onSaved={load} />
            {periods.length === 0 ? <p className="state">No upcoming unavailable periods.</p> : (
              <ul className="list">
                {periods.map((p) => (
                  <li key={p.id} className="row">
                    {editing === `p${p.id}` ? (
                      <PeriodForm initial={p} onSaved={saved} onCancel={() => setEditing(null)} />
                    ) : (
                      <>
                        <div>
                          <strong>{p.reason || "Unavailable"}</strong>
                          <div className="muted">{formatRange(p.start_datetime, p.end_datetime)}</div>
                        </div>
                        <div className="row-actions">
                          <button className="btn btn-quiet" onClick={() => setEditing(`p${p.id}`)}>Edit</button>
                          <ConfirmButton label="Delete" confirmLabel="Yes, delete" busyLabel="Deleting…"
                                         onConfirm={() => remove(() => scheduleService.removePeriod(p.id), "Unavailable period deleted.")} />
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
    <RoleGuard allow={["Academic Staff"]}>
      <Availability />
    </RoleGuard>
  );
}

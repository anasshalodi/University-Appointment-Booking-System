"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import { appointmentService, staffService } from "@/lib/api/services";
import { ApiError } from "@/lib/api/client";
import { dayKey, formatDay, formatTime } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Slot, Staff } from "@/types";

function BookingView() {
  const params = useParams<{ id: string }>();
  const staffId = Number(params.id);

  const [staff, setStaff] = useState<Staff | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [s, av] = await Promise.all([staffService.get(staffId), staffService.availability(staffId)]);
      setStaff(s);
      setSlots(av);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load this page.");
      setSlots([]);
    }
  }, [staffId]);

  useEffect(() => {
    if (Number.isNaN(staffId)) {
      setError("This staff member doesn't exist.");
      setSlots([]);
      return;
    }
    load();
  }, [staffId, load]);

  // Group slots by day.
  const byDay = useMemo(() => {
    const map = new Map<string, Slot[]>();
    (slots ?? []).forEach((s) => {
      const k = dayKey(s.start_datetime);
      map.set(k, [...(map.get(k) ?? []), s]);
    });
    return map;
  }, [slots]);

  // Default to the first day that has slots.
  useEffect(() => {
    if (!day || !byDay.has(day)) setDay(byDay.keys().next().value ?? null);
  }, [byDay, day]);

  async function book() {
    if (!selected || submitting) return;
    setSubmitting(true);
    try {
      await appointmentService.book({
        staff_id: staffId,
        start_datetime: selected.start_datetime,
        end_datetime: selected.end_datetime,
      });
      toast.success("Request sent. You'll be notified when the staff member responds.");
      setSelected(null);
      await load(); // the booked slot should disappear
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't book this appointment.";
      toast.error(msg);
      if (err instanceof ApiError && err.status === 409) {
        setSelected(null);
        await load(); // someone else took the slot: show fresh availability
      }
    } finally {
      setSubmitting(false);
    }
  }

  const daySlots = day ? byDay.get(day) ?? [] : [];

  return (
    <>
      <Header />
      <main className="page">
        <Link href="/staff" className="muted">← Back to staff</Link>

        {error && <p className="alert" role="alert">{error}</p>}
        {!error && slots === null && <p className="state">Loading availability…</p>}

        {staff && (
          <>
            <h1>{staff.full_name}</h1>
            <p className="muted">{staff.department} · {staff.office_location}</p>
          </>
        )}

        {slots && !error && byDay.size === 0 && (
          <p className="state">No open times right now. Check back later or try another staff member.</p>
        )}

        {byDay.size > 0 && (
          <>
            <h2>Pick a day</h2>
            <div className="chips" role="tablist">
              {[...byDay.keys()].map((k) => (
                <button key={k} role="tab" aria-selected={k === day}
                        className={`chip ${k === day ? "chip-on" : ""}`}
                        onClick={() => { setDay(k); setSelected(null); }}>
                  {formatDay(byDay.get(k)![0].start_datetime)}
                </button>
              ))}
            </div>

            <h2>Pick a time</h2>
            <div className="chips">
              {daySlots.map((s) => (
                <button key={s.start_datetime}
                        className={`chip ${selected?.start_datetime === s.start_datetime ? "chip-on" : ""}`}
                        aria-pressed={selected?.start_datetime === s.start_datetime}
                        onClick={() => setSelected(s)}>
                  {formatTime(s.start_datetime)} – {formatTime(s.end_datetime)}
                </button>
              ))}
            </div>
          </>
        )}

        {selected && staff && (
          <div className="panel confirm">
            <p>
              Request a meeting with <strong>{staff.full_name}</strong> on{" "}
              <strong>{formatDay(selected.start_datetime)}</strong>,{" "}
              {formatTime(selected.start_datetime)} – {formatTime(selected.end_datetime)}.
            </p>
            <button className="btn" onClick={book} disabled={submitting}>
              {submitting ? "Sending request…" : "Request appointment"}
            </button>
          </div>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Student"]}>
      <BookingView />
    </RoleGuard>
  );
}

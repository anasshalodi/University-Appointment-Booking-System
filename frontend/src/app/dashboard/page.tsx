"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/client";
import { appointmentService, scheduleService } from "@/lib/api/services";
import { dayKey, errorText, formatRange } from "@/lib/format";
import { studentLabel } from "@/lib/appointments";
import type { Appointment, Schedule } from "@/types";

function StaffDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[] | null>(null); // null = loading
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([appointmentService.requests(), scheduleService.mine()])
      .then(([a, s]) => { setAppointments(a); setSchedule(s); })
      .catch((err) =>
        setError(
          err instanceof ApiError && err.status === 404
            ? "Your staff profile isn't set up yet. Ask an administrator to add your department and office."
            : errorText(err, "Couldn't load your dashboard.")
        )
      );
  }, []);

  const now = Date.now();
  const future = (appointments ?? []).filter((a) => Date.parse(a.start_datetime) > now);
  const pending = future.filter((a) => a.status === "Pending");
  const accepted = future.filter((a) => a.status === "Accepted");
  const today = dayKey(new Date().toISOString());

  return (
    <>
      <Header />
      <main className="page">
        <h1>Welcome, {user?.full_name}</h1>
        {error && <p className="alert" role="alert">{error}</p>}
        {!error && !appointments && <p className="state">Loading your dashboard…</p>}

        {appointments && schedule && (
          <>
            {schedule.working_hours.length === 0 && (
              <p className="notice">
                Students can&apos;t book you yet.{" "}
                <Link href="/dashboard/availability">Add your working hours</Link> to open time slots.
              </p>
            )}
            <div className="stats">
              <Link className="stat" href="/dashboard/appointments">
                <strong>{pending.length}</strong>Waiting for your reply
              </Link>
              <Link className="stat" href="/dashboard/appointments">
                <strong>{accepted.filter((a) => dayKey(a.start_datetime) === today).length}</strong>Still to come today
              </Link>
              <Link className="stat" href="/dashboard/appointments">
                <strong>{accepted.length}</strong>Upcoming in total
              </Link>
            </div>

            <h2>Next appointments</h2>
            {accepted.length === 0 ? (
              <p className="state">No upcoming appointments.</p>
            ) : (
              <ul className="list">
                {accepted.slice(0, 5).map((a) => (
                  <li key={a.appointment_id} className="row">
                    <div>
                      <strong>{studentLabel(a)}</strong>
                      <div className="muted">{formatRange(a.start_datetime, a.end_datetime)}</div>
                    </div>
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
      <StaffDashboard />
    </RoleGuard>
  );
}

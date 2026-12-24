"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { errorText, formatDay, formatTime } from "@/lib/format";
import { toast } from "@/lib/toast";

function NotificationsView() {
  const { user } = useAuth();
  const { items, unread, error, refresh, markRead } = useNotifications();
  const [busy, setBusy] = useState(false);

  useEffect(() => { refresh(); }, [refresh]);

  async function read(ids: number[]) {
    setBusy(true);
    try {
      await markRead(ids);
    } catch (err) {
      toast.error(errorText(err, "Couldn't mark this as read."));
    } finally {
      setBusy(false);
    }
  }

  const appointmentsHref = user?.role === "Student" ? "/appointments" : "/dashboard/appointments";

  return (
    <>
      <Header />
      <main className="page">
        <div className="heading">
          <h1>Notifications</h1>
          {unread > 0 && (
            <button className="btn btn-quiet" disabled={busy}
                    onClick={() => read(items!.filter((n) => !n.is_read).map((n) => n.notification_id))}>
              Mark all as read
            </button>
          )}
        </div>

        {error && <p className="alert" role="alert">{error}</p>}
        {!error && items === null && <p className="state">Loading notifications…</p>}
        {!error && items?.length === 0 && (
          <p className="state">Nothing yet. Updates about your appointments will appear here.</p>
        )}

        {items && items.length > 0 && (
          <ul className="list">
            {items.map((n) => (
              <li key={n.notification_id} className={`row ${n.is_read ? "" : "row-unread"}`}>
                <div>
                  {n.is_read ? n.message : <strong>{n.message}</strong>}
                  <div className="muted">{formatDay(n.created_at)} · {formatTime(n.created_at)}</div>
                </div>
                <div className="row-actions">
                  <Link className="btn btn-quiet" href={appointmentsHref}>View appointments</Link>
                  {!n.is_read && (
                    <button className="btn btn-quiet" disabled={busy} onClick={() => read([n.notification_id])}>
                      Mark as read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Student", "Academic Staff"]}>
      <NotificationsView />
    </RoleGuard>
  );
}

"use client";
import { useEffect, useState, type FormEvent } from "react";
import RoleGuard from "@/components/RoleGuard";
import Header from "@/components/Header";
import { adminService } from "@/lib/api/services";
import { errorText } from "@/lib/format";
import { toast } from "@/lib/toast";

const SLOT_LENGTHS = [15, 20, 30, 45, 60];

function SettingsView() {
  const [loaded, setLoaded] = useState(false);
  const [slot, setSlot] = useState(30);
  const [days, setDays] = useState("7");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminService.settings()
      .then((s) => { setSlot(s.slot_minutes); setDays(String(s.booking_window_days)); setLoaded(true); })
      .catch((err) => setLoadError(errorText(err, "Couldn't load the settings.")));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const window = Number(days);
    if (!Number.isInteger(window) || window < 1 || window > 60) return setError("Enter a whole number of days from 1 to 60.");
    setSaving(true);
    setError(null);
    try {
      await adminService.saveSettings({ slot_minutes: slot, booking_window_days: window });
      toast.success("Settings saved.");
    } catch (err) {
      setError(errorText(err, "Couldn't save the settings."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Header />
      <main className="page">
        <h1>System settings</h1>
        <p className="muted">These apply to new bookings. Appointments that already exist don&apos;t change.</p>
        {loadError && <p className="alert" role="alert">{loadError}</p>}
        {!loadError && !loaded && <p className="state">Loading settings…</p>}

        {loaded && (
          <form className="form" onSubmit={submit} noValidate>
            <label>Appointment length
              <select value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
                {SLOT_LENGTHS.map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </label>
            <label>Days students can book ahead, including today
              <input type="number" min={1} max={60} value={days} onChange={(e) => setDays(e.target.value)} />
            </label>
            <div className="form-actions"><button className="btn" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button></div>
            {error && <p className="field-error" role="alert">{error}</p>}
          </form>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <RoleGuard allow={["Administrator"]}>
      <SettingsView />
    </RoleGuard>
  );
}

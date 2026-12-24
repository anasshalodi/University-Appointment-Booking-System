/** All appointment times are campus times, whatever time zone the browser is in. */
const timeZone = "Asia/Hebron";

export const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone }); // YYYY-MM-DD

export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { timeZone, weekday: "long", month: "short", day: "numeric" });

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" });

/** Same day: "Monday, Jan 4 · 9:00 AM – 10:00 AM". Otherwise both days are shown. */
export const formatRange = (start: string, end: string) =>
  dayKey(start) === dayKey(end)
    ? `${formatDay(start)} · ${formatTime(start)} – ${formatTime(end)}`
    : `${formatDay(start)}, ${formatTime(start)} – ${formatDay(end)}, ${formatTime(end)}`;

/** ISO date-time to the "YYYY-MM-DDTHH:mm" value used by <input type="datetime-local">. */
export const toLocalInput = (iso: string) =>
  `${dayKey(iso)}T${new Date(iso).toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" })}`;

/** "14:30:00" to "2:30 PM". */
export const formatClock = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

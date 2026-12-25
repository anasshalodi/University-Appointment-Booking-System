import { DateTime } from 'luxon';

const zone = 'Asia/Hebron';

type Hours = { day_of_week: string; start_time: string; end_time: string };

/** Whether a time range fits completely inside one of the weekly working periods. */
export function fitsWorkingHours(hours: Hours[], start: Date, end: Date) {
  const day = DateTime.fromJSDate(start, { zone });
  const at = (time: string) => DateTime.fromISO(`${day.toISODate()}T${time}`, { zone }).toMillis();
  return hours.some(hour =>
    hour.day_of_week === day.setLocale('en').weekdayLong
    && start.getTime() >= at(hour.start_time)
    && end.getTime() <= at(hour.end_time));
}

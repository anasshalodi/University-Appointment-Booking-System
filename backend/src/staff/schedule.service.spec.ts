import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DateTime, Settings } from 'luxon';
import { Appointment, AppointmentStatus } from '../appointments/appointment.entity';
import { FakeDatabase } from '../test-helpers/fake-database';
import { ScheduleService } from './schedule.service';
import { SettingsService } from '../settings/settings.service';
import { StaffProfile } from './staff-profile.entity';
import { StaffService } from './staff.service';
import { UnavailablePeriod } from './unavailable-period.entity';
import { WorkingHour } from './working-hour.entity';

/** Milliseconds for a campus (Asia/Hebron) wall-clock time. */
const hebron = (iso: string) => DateTime.fromISO(iso, { zone: 'Asia/Hebron' }).toMillis();
const hebronDate = (iso: string) => new Date(hebron(iso));
const MONDAY = '2027-01-04';

function setup(now = '2026-12-20T10:00', settings = { slot_minutes: 30, booking_window_days: 30 }) {
  const fixedNow = hebron(now); // computed before overriding the clock
  Settings.now = () => fixedNow;
  const db = new FakeDatabase();
  db.seed(StaffProfile, [
    { staff_id: 2, department: 'Physics', office_location: 'B15' },
    { staff_id: 3, department: 'Math', office_location: 'C2' },
  ]);
  const staff = { get: jest.fn(async (staff_id: number) => ({ staff_id })) };
  const service = new ScheduleService(
    staff as unknown as StaffService,
    db.repository<WorkingHour>(WorkingHour),
    db.repository<UnavailablePeriod>(UnavailablePeriod),
    db.repository<Appointment>(Appointment),
    { get: async () => settings } as unknown as SettingsService,
  );
  return { db, service, staff };
}

const monday = (start_time: string, end_time: string) => ({ day_of_week: 'Monday', start_time, end_time });
const iso = (date: Date) => date.toISOString();

afterEach(() => {
  Settings.now = () => Date.now();
});

describe('Working hours', () => {
  it('saves valid working hours for staff', async () => {
    const { service, db } = setup();

    await service.saveHours(2, monday('09:00', '12:00'));

    expect(db.rows(WorkingHour)).toEqual([expect.objectContaining({ staff_id: 2, day_of_week: 'Monday', start_time: '09:00', end_time: '12:00' })]);
  });

  it.each([['12:00', '09:00'], ['09:00', '09:00']])('rejects invalid hours %s-%s', async (start, end) => {
    const { service, db } = setup();

    await expect(service.saveHours(2, monday(start, end))).rejects.toThrow(new BadRequestException('Invalid working hours'));
    expect(db.rows(WorkingHour)).toHaveLength(0);
  });

  it('rejects hours that overlap an existing period on the same day', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);

    await expect(service.saveHours(2, monday('11:00', '13:00'))).rejects.toThrow(ConflictException);
    expect(db.rows(WorkingHour)).toHaveLength(1);
  });

  it('allows adjacent working periods', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);

    await service.saveHours(2, monday('12:00', '13:00'));

    expect(db.rows(WorkingHour)).toHaveLength(2);
  });

  it('allows editing an hour without conflicting with itself', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ id: 1, staff_id: 2, ...monday('09:00', '12:00') }]);

    await service.saveHours(2, monday('09:00', '12:30'), 1);

    expect(db.rows(WorkingHour)).toEqual([expect.objectContaining({ id: 1, end_time: '12:30' })]);
  });

  it("rejects editing another staff member's working hours", async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ id: 1, staff_id: 2, ...monday('09:00', '12:00') }]);

    await expect(service.saveHours(3, monday('09:00', '10:00'), 1))
      .rejects.toThrow(new NotFoundException('Working hours not found'));
    expect(db.rows(WorkingHour)[0].end_time).toBe('12:00');
  });

  it("does not delete another staff member's working hours", async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ id: 1, staff_id: 2, ...monday('09:00', '12:00') }]);

    await expect(service.removeHours(3, 1)).rejects.toThrow(NotFoundException);
    await service.removeHours(2, 1);
    expect(db.rows(WorkingHour)).toHaveLength(0);
  });

  it('rejects working hours for an unknown staff profile', async () => {
    const { service } = setup();
    await expect(service.saveHours(99, monday('09:00', '12:00'))).rejects.toThrow(new NotFoundException('Staff profile not found'));
  });
});

describe('Unavailable periods', () => {
  it('adds a period and stores it as UTC', async () => {
    const { service, db } = setup();

    await service.savePeriod(2, { start_datetime: `${MONDAY}T10:00:00`, end_datetime: `${MONDAY}T11:00:00`, reason: 'Lecture' });

    const [period] = db.rows(UnavailablePeriod);
    expect(iso(period.start_datetime)).toBe(`${MONDAY}T08:00:00.000Z`);
    expect(iso(period.end_datetime)).toBe(`${MONDAY}T09:00:00.000Z`);
    expect(period.reason).toBe('Lecture');
  });

  it.each([[`${MONDAY}T11:00:00`, `${MONDAY}T10:00:00`], [`${MONDAY}T10:00:00`, `${MONDAY}T10:00:00`]])(
    'rejects an invalid range %s to %s', async (start, end) => {
      const { service, db } = setup();

      await expect(service.savePeriod(2, { start_datetime: start, end_datetime: end }))
        .rejects.toThrow(new BadRequestException('Invalid blocked period'));
      expect(db.rows(UnavailablePeriod)).toHaveLength(0);
    },
  );

  it('rejects a period for an unknown staff member', async () => {
    const { service, staff } = setup();
    staff.get.mockRejectedValueOnce(new NotFoundException('Active staff profile not found'));

    await expect(service.savePeriod(99, { start_datetime: `${MONDAY}T10:00:00`, end_datetime: `${MONDAY}T11:00:00` }))
      .rejects.toThrow(NotFoundException);
  });

  it("edits only the staff member's own periods", async () => {
    const { service, db } = setup();
    db.seed(UnavailablePeriod, [{ id: 1, staff_id: 2, start_datetime: hebronDate(`${MONDAY}T10:00`), end_datetime: hebronDate(`${MONDAY}T11:00`), reason: '' }]);
    const change = { start_datetime: `${MONDAY}T13:00:00`, end_datetime: `${MONDAY}T14:00:00` };

    await expect(service.savePeriod(3, change, 1)).rejects.toThrow(new NotFoundException('Blocked period not found'));
    await expect(service.savePeriod(2, change, 1)).resolves.toMatchObject({ id: 1 });
  });

  it("removes only the staff member's own periods", async () => {
    const { service, db } = setup();
    db.seed(UnavailablePeriod, [{ id: 1, staff_id: 2, start_datetime: hebronDate(`${MONDAY}T10:00`), end_datetime: hebronDate(`${MONDAY}T11:00`), reason: '' }]);

    await expect(service.removePeriod(3, 1)).rejects.toThrow(new NotFoundException('Blocked period not found'));
    await service.removePeriod(2, 1);
    expect(db.rows(UnavailablePeriod)).toHaveLength(0);
  });
});

describe('Schedule changes and existing appointments', () => {
  const { ACCEPTED, PENDING, REJECTED, CANCELLED } = AppointmentStatus;

  /** Monday 09:00-12:00 working hours with one 10:00-10:30 appointment. */
  function withAppointment(status: AppointmentStatus, now?: string) {
    const context = setup(now);
    context.db.seed(WorkingHour, [{ id: 1, staff_id: 2, ...monday('09:00', '12:00') }]);
    context.db.seed(Appointment, [{
      student_id: 10, staff_id: 2, status,
      start_datetime: hebronDate(`${MONDAY}T10:00`), end_datetime: hebronDate(`${MONDAY}T10:30`),
    }]);
    return context;
  }
  const period = (start: string, end: string) => ({
    start_datetime: `${MONDAY}T${start}:00`, end_datetime: `${MONDAY}T${end}:00`, reason: 'Lecture',
  });

  it.each([PENDING, ACCEPTED])('refuses to delete hours that a %s appointment needs', async status => {
    const { service, db } = withAppointment(status);

    await expect(service.removeHours(2, 1)).rejects.toThrow(ConflictException);
    expect(db.rows(WorkingHour)).toHaveLength(1);
  });

  it.each([
    ['shortening them', monday('09:00', '10:00')],
    ['moving them to another day', { ...monday('09:00', '12:00'), day_of_week: 'Tuesday' }],
  ])('refuses to change those hours by %s', async (_name, dto) => {
    const { service, db } = withAppointment(ACCEPTED);

    await expect(service.saveHours(2, dto, 1)).rejects.toThrow(ConflictException);
    expect(db.rows(WorkingHour)[0]).toMatchObject(monday('09:00', '12:00'));
  });

  it('allows a change that still covers the appointment', async () => {
    const { service, db } = withAppointment(ACCEPTED);

    await service.saveHours(2, monday('10:00', '11:00'), 1);

    expect(db.rows(WorkingHour)[0]).toMatchObject(monday('10:00', '11:00'));
  });

  it.each([PENDING, ACCEPTED])('refuses to add or move an unavailable period onto a %s appointment', async status => {
    const { service, db } = withAppointment(status);
    await expect(service.savePeriod(2, period('10:15', '11:00'))).rejects.toThrow(ConflictException);

    db.seed(UnavailablePeriod, [{ id: 5, staff_id: 2, start_datetime: hebronDate(`${MONDAY}T11:00`), end_datetime: hebronDate(`${MONDAY}T11:30`) }]);
    await expect(service.savePeriod(2, period('10:00', '10:30'), 5)).rejects.toThrow(ConflictException);
    expect(db.rows(UnavailablePeriod)).toEqual([expect.objectContaining({ start_datetime: hebronDate(`${MONDAY}T11:00`) })]);
  });

  it('allows a period that only touches the appointment', async () => {
    const { service, db } = withAppointment(ACCEPTED);

    await service.savePeriod(2, period('10:30', '11:00'));

    expect(db.rows(UnavailablePeriod)).toHaveLength(1);
  });

  it.each([REJECTED, CANCELLED])('does not let a %s appointment block changes', async status => {
    const { service, db } = withAppointment(status);

    await service.savePeriod(2, period('10:00', '10:30'));
    await service.removeHours(2, 1);

    expect(db.rows(WorkingHour)).toHaveLength(0);
  });

  it('does not let a past appointment block changes', async () => {
    const { service, db } = withAppointment(ACCEPTED, '2027-01-04T11:00');

    await service.removeHours(2, 1);

    expect(db.rows(WorkingHour)).toHaveLength(0);
  });
});

describe('Available appointment slots', () => {
  it('generates 30-minute slots for a working period, in UTC', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);

    const slots = await service.availability(2, MONDAY);

    expect(slots).toHaveLength(6);
    expect(slots[0]).toEqual({ start_datetime: `${MONDAY}T07:00:00.000Z`, end_datetime: `${MONDAY}T07:30:00.000Z` });
    expect(slots[5]).toEqual({ start_datetime: `${MONDAY}T09:30:00.000Z`, end_datetime: `${MONDAY}T10:00:00.000Z` });
  });

  it('starts slots at the beginning of each working period', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:15', '10:45') }]);

    const starts = (await service.availability(2, MONDAY)).map(slot => slot.start_datetime);

    expect(starts).toEqual([`${MONDAY}T07:15:00.000Z`, `${MONDAY}T07:45:00.000Z`, `${MONDAY}T08:15:00.000Z`]);
  });

  it('excludes slots that overlap an unavailable period', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);
    db.seed(UnavailablePeriod, [{ staff_id: 2, start_datetime: hebronDate(`${MONDAY}T10:00`), end_datetime: hebronDate(`${MONDAY}T10:30`), reason: 'Meeting' }]);

    const starts = (await service.availability(2, MONDAY)).map(slot => slot.start_datetime);

    expect(starts).toHaveLength(5);
    expect(starts).not.toContain(`${MONDAY}T08:00:00.000Z`);
  });

  it('excludes slots booked as Pending or Accepted', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);
    db.seed(Appointment, [
      { student_id: 10, staff_id: 2, start_datetime: hebronDate(`${MONDAY}T09:00`), end_datetime: hebronDate(`${MONDAY}T09:30`), status: AppointmentStatus.PENDING },
      { student_id: 11, staff_id: 2, start_datetime: hebronDate(`${MONDAY}T09:30`), end_datetime: hebronDate(`${MONDAY}T10:00`), status: AppointmentStatus.ACCEPTED },
    ]);

    const starts = (await service.availability(2, MONDAY)).map(slot => slot.start_datetime);

    expect(starts).toHaveLength(4);
    expect(starts).not.toContain(`${MONDAY}T07:00:00.000Z`);
    expect(starts).not.toContain(`${MONDAY}T07:30:00.000Z`);
  });

  it('releases slots of Rejected and Cancelled appointments', async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);
    db.seed(Appointment, [
      { student_id: 10, staff_id: 2, start_datetime: hebronDate(`${MONDAY}T10:00`), end_datetime: hebronDate(`${MONDAY}T10:30`), status: AppointmentStatus.REJECTED },
      { student_id: 11, staff_id: 2, start_datetime: hebronDate(`${MONDAY}T10:30`), end_datetime: hebronDate(`${MONDAY}T11:00`), status: AppointmentStatus.CANCELLED },
    ]);

    expect(await service.availability(2, MONDAY)).toHaveLength(6);
  });

  it("does not let another staff member's bookings hide slots", async () => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);
    db.seed(Appointment, [{ student_id: 10, staff_id: 3, start_datetime: hebronDate(`${MONDAY}T09:00`), end_datetime: hebronDate(`${MONDAY}T09:30`), status: AppointmentStatus.PENDING }]);

    expect(await service.availability(2, MONDAY)).toHaveLength(6);
  });

  it('skips slots that have already started', async () => {
    const { service, db } = setup('2027-01-04T10:15');
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);

    const starts = (await service.availability(2, MONDAY)).map(slot => slot.start_datetime);

    expect(starts).toEqual([`${MONDAY}T08:30:00.000Z`, `${MONDAY}T09:00:00.000Z`, `${MONDAY}T09:30:00.000Z`]);
  });

  it('returns no slots on a day without working hours', async () => {
    const { service } = setup();
    expect(await service.availability(2, MONDAY)).toEqual([]);
  });

  it.each(['2027-02-30', 'tomorrow'])('rejects the invalid date %s', async date => {
    const { service, db } = setup();
    db.seed(WorkingHour, [{ staff_id: 2, ...monday('09:00', '12:00') }]);

    await expect(service.availability(2, date)).rejects.toThrow(new BadRequestException('Expected a valid YYYY-MM-DD date'));
  });
});

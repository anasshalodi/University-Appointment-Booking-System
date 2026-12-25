import {
  BadRequestException, ConflictException, ForbiddenException, NotFoundException,
} from '@nestjs/common';
import { DateTime, Settings } from 'luxon';
import { AuthenticatedUser } from '../auth/current-user.decorator';
import { FakeDatabase } from '../test-helpers/fake-database';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { StaffProfile } from '../staff/staff-profile.entity';
import { StaffService } from '../staff/staff.service';
import { UnavailablePeriod } from '../staff/unavailable-period.entity';
import { WorkingHour } from '../staff/working-hour.entity';
import { RoleNames } from '../users/role.entity';
import { Appointment, AppointmentStatus } from './appointment.entity';
import { AppointmentsService } from './appointments.service';

const { PENDING, ACCEPTED, REJECTED, CANCELLED } = AppointmentStatus;
const MONDAY = '2027-01-04';
const TUESDAY = '2027-01-05';
const student = (id: number): AuthenticatedUser => ({ id, fullName: `Student ${id}`, email: `s${id}@uni.edu`, role: RoleNames.STUDENT });
const staffMember = (id: number): AuthenticatedUser => ({ id, fullName: `Staff ${id}`, email: `t${id}@uni.edu`, role: RoleNames.STAFF });

/** Milliseconds for a campus (Asia/Hebron) wall-clock time. */
const hebron = (iso: string) => DateTime.fromISO(iso, { zone: 'Asia/Hebron' }).toMillis();
const hebronDate = (iso: string) => new Date(hebron(iso));

function setup(now = '2026-12-20T10:00', settings = { slot_minutes: 30, booking_window_days: 30 }) {
  const fixedNow = hebron(now); // computed before overriding the clock
  Settings.now = () => fixedNow;
  const db = new FakeDatabase();
  db.seed(StaffProfile, [
    { staff_id: 2, department: 'Physics', office_location: 'B15' },
    { staff_id: 3, department: 'Math', office_location: 'C2' },
  ]);
  db.seed(WorkingHour, [
    { staff_id: 2, day_of_week: 'Monday', start_time: '09:00', end_time: '12:00' },
    { staff_id: 3, day_of_week: 'Monday', start_time: '09:00', end_time: '12:00' },
    { staff_id: 2, day_of_week: 'Tuesday', start_time: '09:00', end_time: '12:00' },
  ]);
  db.seed(UnavailablePeriod, [
    { staff_id: 2, start_datetime: hebronDate(`${TUESDAY}T10:00`), end_datetime: hebronDate(`${TUESDAY}T10:30`), reason: 'Meeting' },
  ]);
  const staff = {
    get: jest.fn(async (staff_id: number) => {
      if (staff_id !== 2 && staff_id !== 3) throw new NotFoundException('Active staff profile not found');
      return { staff_id };
    }),
  };
  const repository = db.repository<Appointment>(Appointment);
  const notifications = { create: jest.fn(async () => undefined) };
  const service = new AppointmentsService(
    staff as unknown as StaffService, notifications as unknown as NotificationsService, repository,
    { get: async () => settings } as unknown as SettingsService,
  );
  return { db, service, repository, notifications };
}

/** Seeds an appointment directly, so a test can start from a known state. */
function seedAppointment(db: FakeDatabase, fields: { student_id: number; staff_id: number; time: string; status?: AppointmentStatus }) {
  const start = hebronDate(`${MONDAY}T${fields.time}`);
  db.seed(Appointment, [{
    student_id: fields.student_id,
    staff_id: fields.staff_id,
    start_datetime: start,
    end_datetime: new Date(start.getTime() + 30 * 60_000),
    status: fields.status ?? PENDING,
  }]);
  return db.rows(Appointment).at(-1)!.appointment_id as number;
}

const bookingFor = (staff_id: number, time: string, endTime: string, date = MONDAY) => ({
  staff_id,
  start_datetime: `${date}T${time}:00`,
  end_datetime: `${date}T${endTime}:00`,
});

afterEach(() => {
  Settings.now = () => Date.now();
});

describe('Booking an appointment', () => {
  it('creates a Pending appointment stored in UTC', async () => {
    const { service, db } = setup();

    const appointment = await service.book(student(10), bookingFor(2, '09:00', '09:30'));

    expect(appointment).toMatchObject({ student_id: 10, staff_id: 2, status: PENDING });
    expect(appointment.start_datetime.toISOString()).toBe(`${MONDAY}T07:00:00.000Z`);
    expect(appointment.end_datetime.toISOString()).toBe(`${MONDAY}T07:30:00.000Z`);
    expect(db.rows(Appointment)).toHaveLength(1);
  });

  it('rejects a booking in the past', async () => {
    const { service } = setup('2027-01-04T10:00');

    await expect(service.book(student(10), bookingFor(2, '09:00', '09:30')))
      .rejects.toThrow(new BadRequestException('Appointments cannot be booked in the past'));
  });

  it.each([
    ['a 60-minute range', '09:00', '10:00'],
    ['a 15-minute range', '09:00', '09:15'],
    ['an end before the start', '09:30', '09:00'],
  ])('rejects an invalid duration (%s)', async (_label, start, end) => {
    const { service } = setup();

    await expect(service.book(student(10), bookingFor(2, start, end)))
      .rejects.toThrow(BadRequestException);
  });

  it('rejects a date that is not valid ISO text', async () => {
    const { service } = setup();

    await expect(service.book(student(10), { staff_id: 2, start_datetime: 'not-a-date', end_datetime: `${MONDAY}T09:30:00` }))
      .rejects.toThrow(new BadRequestException('Expected valid ISO date-times'));
  });

  it('uses the appointment length from the system settings', async () => {
    const { service } = setup(undefined, { slot_minutes: 60, booking_window_days: 30 });

    await expect(service.book(student(10), bookingFor(2, '09:00', '09:30'))).rejects.toThrow('exactly 60 minutes');
    await expect(service.book(student(10), bookingFor(2, '09:00', '10:00'))).resolves.toMatchObject({ status: PENDING });
  });

  it('rejects a booking beyond the booking window', async () => {
    const { service } = setup(undefined, { slot_minutes: 30, booking_window_days: 7 });

    await expect(service.book(student(10), bookingFor(2, '09:00', '09:30'))).rejects.toThrow('at most 7 days ahead');
  });

  it('rejects a start that is not on the 30-minute grid of the working period', async () => {
    const { service } = setup();

    await expect(service.book(student(10), bookingFor(2, '09:15', '09:45'))).rejects.toThrow(BadRequestException);
  });

  it.each([
    ['after the working period ends', '12:00', '12:30', MONDAY],
    ['before the working period starts', '08:30', '09:00', MONDAY],
    ['on a day with no working hours', '09:00', '09:30', '2027-01-03'],
  ])('rejects a booking outside working hours (%s)', async (_label, start, end, date) => {
    const { service } = setup();

    await expect(service.book(student(10), bookingFor(2, start, end, date)))
      .rejects.toThrow(new BadRequestException('The appointment must fall on a 30-minute slot within working hours'));
  });

  it('rejects a booking during an unavailable period', async () => {
    const { service } = setup();

    await expect(service.book(student(10), bookingFor(2, '10:00', '10:30', TUESDAY)))
      .rejects.toThrow(new ConflictException('The staff member is unavailable at this time'));
  });

  it('rejects a duplicate request from the same student for the same slot', async () => {
    const { service } = setup();
    await service.book(student(10), bookingFor(2, '09:00', '09:30'));

    await expect(service.book(student(10), bookingFor(2, '09:00', '09:30')))
      .rejects.toThrow(new ConflictException('You have already requested this appointment'));
  });

  it('rejects an overlapping booking for the same staff member', async () => {
    const { service, db } = setup();
    seedAppointment(db, { student_id: 11, staff_id: 2, time: '09:00' });

    await expect(service.book(student(10), bookingFor(2, '09:00', '09:30')))
      .rejects.toThrow(new ConflictException('This time slot is already booked'));
  });

  it('rejects an overlapping booking for the same student with another staff member', async () => {
    const { service } = setup();
    await service.book(student(10), bookingFor(2, '09:00', '09:30'));

    await expect(service.book(student(10), bookingFor(3, '09:00', '09:30')))
      .rejects.toThrow(new ConflictException('You already have an appointment at this time'));
  });

  it('allows adjacent appointments for the same student and staff member', async () => {
    const { service } = setup();
    await service.book(student(10), bookingFor(2, '09:00', '09:30'));

    await expect(service.book(student(10), bookingFor(2, '09:30', '10:00'))).resolves.toMatchObject({ status: PENDING });
  });

  it.each([PENDING, ACCEPTED])('treats a %s appointment as blocking the slot', async status => {
    const { service, db } = setup();
    seedAppointment(db, { student_id: 11, staff_id: 2, time: '09:00', status });

    await expect(service.book(student(10), bookingFor(2, '09:00', '09:30'))).rejects.toThrow(ConflictException);
  });

  it.each([REJECTED, CANCELLED])('releases the slot of a %s appointment', async status => {
    const { service, db } = setup();
    seedAppointment(db, { student_id: 11, staff_id: 2, time: '09:00', status });

    await expect(service.book(student(10), bookingFor(2, '09:00', '09:30'))).resolves.toMatchObject({ status: PENDING });
  });

  it('rejects a booking for an unknown staff member', async () => {
    const { service } = setup();

    await expect(service.book(student(10), bookingFor(99, '09:00', '09:30')))
      .rejects.toThrow(NotFoundException);
  });
});

describe('Staff decisions on requests', () => {
  it('accepts a pending request', async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });

    await expect(service.accept(staffMember(2), id)).resolves.toMatchObject({ status: ACCEPTED });
  });

  it('rejects a pending request', async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });

    await expect(service.reject(staffMember(2), id)).resolves.toMatchObject({ status: REJECTED });
  });

  it.each([ACCEPTED, REJECTED, CANCELLED])('cannot accept or reject a %s appointment', async status => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status });

    await expect(service.accept(staffMember(2), id)).rejects.toThrow(ConflictException);
    await expect(service.reject(staffMember(2), id)).rejects.toThrow(ConflictException);
  });

  it("cannot decide on another staff member's request", async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });

    await expect(service.accept(staffMember(3), id)).rejects.toThrow(new ForbiddenException('You can only manage your own appointments'));
    await expect(service.reject(staffMember(3), id)).rejects.toThrow(ForbiddenException);
  });

  it('reports an unknown appointment', async () => {
    const { service } = setup();
    await expect(service.accept(staffMember(2), 999)).rejects.toThrow(new NotFoundException('Appointment not found'));
  });

  it('cancels an accepted appointment', async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status: ACCEPTED });

    await expect(service.cancel(staffMember(2), id)).resolves.toMatchObject({ status: CANCELLED });
  });

  it('cannot cancel a pending request, which must be rejected instead', async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });

    await expect(service.cancel(staffMember(2), id)).rejects.toThrow(ConflictException);
  });

  it("cannot cancel another staff member's appointment", async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status: ACCEPTED });

    await expect(service.cancel(staffMember(3), id)).rejects.toThrow(ForbiddenException);
  });

  it('lists only the staff member’s own requests and scheduled appointments', async () => {
    const { service, db } = setup();
    seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status: ACCEPTED });
    seedAppointment(db, { student_id: 11, staff_id: 2, time: '09:30', status: PENDING });
    seedAppointment(db, { student_id: 12, staff_id: 3, time: '09:00', status: ACCEPTED });

    expect((await service.requests(2)).map(a => a.status)).toEqual([ACCEPTED, PENDING]);
    expect((await service.scheduled(2)).map(a => a.status)).toEqual([ACCEPTED]);
  });
});

describe('Student actions', () => {
  it.each([PENDING, ACCEPTED])('lets the student cancel a %s appointment', async status => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status });

    await expect(service.cancel(student(10), id)).resolves.toMatchObject({ status: CANCELLED });
  });

  it.each([REJECTED, CANCELLED])('does not let the student cancel a %s appointment again', async status => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status });

    await expect(service.cancel(student(10), id)).rejects.toThrow(ConflictException);
  });

  it("does not let a student cancel another student's appointment", async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });

    await expect(service.cancel(student(11), id)).rejects.toThrow(new ForbiddenException('You can only manage your own appointments'));
  });

  it('lists only the student’s own appointments, including history', async () => {
    const { service, db } = setup();
    seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status: CANCELLED });
    seedAppointment(db, { student_id: 10, staff_id: 3, time: '10:00', status: PENDING });
    seedAppointment(db, { student_id: 11, staff_id: 2, time: '09:30', status: PENDING });

    expect((await service.mine(10)).map(a => a.status)).toEqual([CANCELLED, PENDING]);
  });
});

describe('Releasing availability after a decision', () => {
  it('frees the slot once the student cancels, so another student can book it', async () => {
    const { service } = setup();
    const booked = await service.book(student(10), bookingFor(2, '09:00', '09:30'));

    await service.cancel(student(10), booked.appointment_id);

    await expect(service.book(student(11), bookingFor(2, '09:00', '09:30'))).resolves.toMatchObject({ status: PENDING });
  });

  it('frees the slot once staff reject the request', async () => {
    const { service } = setup();
    const booked = await service.book(student(10), bookingFor(2, '09:00', '09:30'));

    await service.reject(staffMember(2), booked.appointment_id);

    await expect(service.book(student(11), bookingFor(2, '09:00', '09:30'))).resolves.toMatchObject({ status: PENDING });
  });
});

describe('Concurrent status changes', () => {
  it('fails cleanly when the status changed between the check and the update', async () => {
    const { service, db, repository } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });
    jest.spyOn(repository, 'update').mockResolvedValueOnce({ affected: 0, raw: [], generatedMaps: [] });
    jest.spyOn(db, 'getRepository').mockReturnValueOnce(repository);

    await expect(service.accept(staffMember(2), id)).rejects.toThrow(ConflictException);
  });
});

describe('Appointment notifications', () => {
  it('tells the staff member about a new request', async () => {
    const { service, notifications } = setup();

    const appointment = await service.book(student(10), bookingFor(2, '09:00', '09:30'));

    expect(notifications.create).toHaveBeenCalledTimes(1);
    expect(notifications.create).toHaveBeenCalledWith(2, appointment.appointment_id, expect.stringContaining('new appointment request'));
  });

  it('does not notify anyone when a booking is refused', async () => {
    const { service, notifications } = setup();

    await expect(service.book(student(10), bookingFor(2, '10:00', '10:30', TUESDAY))).rejects.toThrow(ConflictException);

    expect(notifications.create).not.toHaveBeenCalled();
  });

  it.each([
    ['accept', PENDING, 'accepted'],
    ['reject', PENDING, 'rejected'],
    ['cancel', ACCEPTED, 'cancelled'],
  ] as const)('tells the student when staff %s an appointment', async (action, status, text) => {
    const { service, db, notifications } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status });

    await service[action](staffMember(2), id);

    expect(notifications.create).toHaveBeenCalledWith(10, id, expect.stringContaining(text));
  });

  it('tells the staff member when a student cancels', async () => {
    const { service, db, notifications } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00', status: ACCEPTED });

    await service.cancel(student(10), id);

    expect(notifications.create).toHaveBeenCalledWith(2, id, expect.stringContaining('student cancelled'));
  });
});

describe('Accepting after the schedule changed', () => {
  it('refuses when the time is now inside an unavailable period', async () => {
    const { service, db, notifications } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });
    db.seed(UnavailablePeriod, [{ staff_id: 2, start_datetime: hebronDate(`${MONDAY}T09:15`), end_datetime: hebronDate(`${MONDAY}T10:00`) }]);

    await expect(service.accept(staffMember(2), id)).rejects.toThrow(ConflictException);

    expect(db.rows(Appointment)[0].status).toBe(PENDING);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('refuses when the time is now outside working hours, but still allows rejecting', async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '14:00' });

    await expect(service.accept(staffMember(2), id)).rejects.toThrow('outside your working hours');
    await expect(service.reject(staffMember(2), id)).resolves.toMatchObject({ status: REJECTED });
  });

  it("ignores another staff member's unavailable period", async () => {
    const { service, db } = setup();
    const id = seedAppointment(db, { student_id: 10, staff_id: 2, time: '09:00' });
    db.seed(UnavailablePeriod, [{ staff_id: 3, start_datetime: hebronDate(`${MONDAY}T09:00`), end_datetime: hebronDate(`${MONDAY}T10:00`) }]);

    await expect(service.accept(staffMember(2), id)).resolves.toMatchObject({ status: ACCEPTED });
  });
});

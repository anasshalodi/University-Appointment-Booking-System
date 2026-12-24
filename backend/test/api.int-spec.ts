import { INestApplication } from '@nestjs/common';
import { DateTime } from 'luxon';
import { accounts, apiFor, signIn, startApp } from './test-app';

type Api = ReturnType<typeof apiFor>;

/** Real HTTP requests through the controllers, guards, services and PostgreSQL. */
describe('UABS API (integration)', () => {
  let app: INestApplication;
  let guest: Api;
  let admin: Api;
  let staff: Api;
  let student: Api;
  let staffId: number;

  const day = DateTime.now().setZone('Asia/Hebron').plus({ days: 2 });
  const slot = (start: string, end: string) => ({
    staff_id: staffId,
    start_datetime: `${day.toISODate()}T${start}:00`,
    end_datetime: `${day.toISODate()}T${end}:00`,
  });

  beforeAll(async () => {
    app = await startApp();
    guest = apiFor(app);
    admin = await signIn(app, accounts.admin);
    staff = await signIn(app, accounts.staff);
    student = await signIn(app, accounts.student);
    staffId = (await staff.get('/auth/me')).body.user_id;
  });

  afterAll(async () => { await app?.close(); });

  describe('Authentication', () => {
    it('POST /auth/login returns 200 and a working JWT', async () => {
      const { body } = await guest.post('/auth/login', accounts.student).expect(200);

      expect(body.access_token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
      const me = await apiFor(app, body.access_token).get('/auth/me').expect(200);
      expect(me.body).toMatchObject({ email: accounts.student.email, role: 'Student' });
    });

    it('rejects a wrong password with 401', () =>
      guest.post('/auth/login', { ...accounts.student, password: 'wrong' }).expect(401));

    it('rejects a missing token with 401', () => guest.get('/appointments/my').expect(401));

    it('rejects a forged token with 401', () => apiFor(app, 'a.b.c').get('/appointments/my').expect(401));
  });

  describe('Authorization', () => {
    it.each([
      ['a student reading user accounts', () => student.get('/admin/users')],
      ['a student reading staff requests', () => student.get('/appointments/requests')],
      ['staff booking an appointment', () => staff.post('/appointments', slot('09:00', '09:30'))],
      ['staff changing settings', () => staff.get('/admin/settings')],
    ])('blocks %s with 403', async (_name, call) => {
      await call().expect(403);
    });
  });

  describe('User accounts: create, read, update, delete', () => {
    let id: number;

    it('creates an account and never returns the password', async () => {
      const roles = (await admin.get('/admin/roles').expect(200)).body as { id: number; name: string }[];
      const { body } = await admin.post('/admin/users', {
        fullName: 'Lina Haddad', email: 'lina@example.com', password: 'Passw0rd!',
        roleId: roles.find(r => r.name === 'Student')!.id,
      }).expect(201);

      id = body.id;
      expect(body).toMatchObject({ fullName: 'Lina Haddad', isActive: true });
      expect(JSON.stringify(body)).not.toContain('password');
    });

    it('reads it back', async () => {
      const { body } = await admin.get(`/admin/users/${id}`).expect(200);
      expect(body.email).toBe('lina@example.com');
    });

    it('updates it', async () => {
      await admin.put(`/admin/users/${id}`, { fullName: 'Lina Saleh' }).expect(200);
      expect((await admin.get(`/admin/users/${id}`)).body.fullName).toBe('Lina Saleh');
    });

    it('stops a disabled account from logging in', async () => {
      await admin.patch(`/admin/users/${id}/status`, { isActive: false }).expect(200);
      await guest.post('/auth/login', { email: 'lina@example.com', password: 'Passw0rd!' }).expect(401);
    });

    it('deletes it', async () => {
      await admin.delete(`/admin/users/${id}`).expect(204);
      await admin.get(`/admin/users/${id}`).expect(404);
    });

    it('rejects invalid data with 400 and a duplicate email with 409', async () => {
      await admin.post('/admin/users', { fullName: 'X', email: 'nope', password: '1', roleId: 1 }).expect(400);
      await guest.post('/auth/register', { fullName: 'Copy', ...accounts.student }).expect(409);
    });
  });

  describe('Booking flow', () => {
    let appointmentId: number;

    it('opens slots from working hours, without the blocked period', async () => {
      await staff.post('/staff/working-hours', {
        day_of_week: day.setLocale('en').weekdayLong, start_time: '09:00', end_time: '11:00',
      }).expect(201);
      await staff.post('/staff/unavailable-periods', {
        start_datetime: `${day.toISODate()}T10:00:00`, end_datetime: `${day.toISODate()}T10:30:00`, reason: 'Lecture',
      }).expect(201);

      const { body } = await student.get(`/staff/${staffId}/availability?date=${day.toISODate()}`).expect(200);
      const starts = body.map((s: { start_datetime: string }) =>
        DateTime.fromISO(s.start_datetime).setZone('Asia/Hebron').toFormat('HH:mm'));
      expect(starts).toEqual(['09:00', '09:30', '10:30']);
    });

    it('books a slot and refuses the same slot again', async () => {
      const { body } = await student.post('/appointments', slot('09:00', '09:30')).expect(201);
      appointmentId = body.appointment.appointment_id;
      expect(body.appointment.status).toBe('Pending');
      await student.post('/appointments', slot('09:00', '09:30')).expect(409);
    });

    it('refuses a time inside an unavailable period', () =>
      student.post('/appointments', slot('10:00', '10:30')).expect(409));

    it('accepts only one of two simultaneous requests for the same slot', async () => {
      const { body } = await guest.post('/auth/register', {
        fullName: 'Second Student', email: 'second@example.com', password: 'Passw0rd!',
      }).expect(201);
      const other = apiFor(app, body.access_token);

      const results = await Promise.all([
        student.post('/appointments', slot('09:30', '10:00')),
        other.post('/appointments', slot('09:30', '10:00')),
      ]);

      expect(results.map(response => response.status).sort()).toEqual([201, 409]);
    });

    it('shows staff the student name but no private details', async () => {
      const { body } = await staff.get('/appointments/requests').expect(200);
      const request = body.find((a: { appointment_id: number }) => a.appointment_id === appointmentId);
      expect(request.student_name).toBe('Test Student');
      expect(request).not.toHaveProperty('student');
    });

    it('accepts the request once and notifies the student', async () => {
      await staff.patch(`/appointments/${appointmentId}/accept`).expect(200);
      await staff.patch(`/appointments/${appointmentId}/accept`).expect(409);

      const { body } = await student.get('/notifications').expect(200);
      expect(body[0]).toMatchObject({ message: 'Your appointment request was accepted.', is_read: false });
      await student.patch(`/notifications/${body[0].id}/read`).expect(200);
      expect((await student.get('/notifications')).body[0].is_read).toBe(true);
    });

    it('frees the slot when the student cancels', async () => {
      await student.patch(`/appointments/${appointmentId}/cancel`).expect(200);
      await student.post('/appointments', slot('09:00', '09:30')).expect(201);
    });
  });

  describe('Role permissions', () => {
    type Permission = { id: number; name: string; roles: { id: number; name: string; allowed: boolean }[] };
    const load = async () => (await admin.get('/admin/permissions').expect(200)).body as Permission[];

    it('switches a feature off and on for a role', async () => {
      const all = await load();
      const role = all[0].roles.find(r => r.name === 'Student')!;
      const granted = all.filter(p => p.roles.some(r => r.id === role.id && r.allowed));
      const withoutBooking = granted.filter(p => p.name !== 'appointments.book').map(p => p.id);

      await admin.put(`/admin/roles/${role.id}/permissions`, { permissionIds: withoutBooking }).expect(200);
      await student.post('/appointments', slot('10:30', '11:00')).expect(403);
      await student.get('/staff').expect(200);

      await admin.put(`/admin/roles/${role.id}/permissions`, { permissionIds: granted.map(p => p.id) }).expect(200);
      await student.post('/appointments', slot('10:30', '11:00')).expect(201);
    });

    it('refuses to give a role a permission meant for another role, or to change administrators', async () => {
      const all = await load();
      const manageUsers = all.find(p => p.name === 'users.manage')!;
      const studentRole = all.find(p => p.name === 'appointments.book')!.roles[0];
      await admin.put(`/admin/roles/${studentRole.id}/permissions`, { permissionIds: [manageUsers.id] }).expect(400);
      await admin.put(`/admin/roles/${manageUsers.roles[0].id}/permissions`, { permissionIds: [] }).expect(400);
    });
  });

  describe('System settings', () => {
    it('changes the appointment length and booking window', async () => {
      await admin.put('/admin/settings', { slot_minutes: 60, booking_window_days: 3 }).expect(200);

      const { body } = await student.get(`/staff/${staffId}/availability`).expect(200);
      for (const s of body) {
        expect(Date.parse(s.end_datetime) - Date.parse(s.start_datetime)).toBe(60 * 60_000);
      }
      const later = day.plus({ days: 7 }).toISODate();
      await student.post('/appointments', {
        staff_id: staffId, start_datetime: `${later}T09:00:00`, end_datetime: `${later}T10:00:00`,
      }).expect(400);
    });

    it('rejects an unsupported value', () =>
      admin.put('/admin/settings', { slot_minutes: 7, booking_window_days: 3 }).expect(400));
  });
});

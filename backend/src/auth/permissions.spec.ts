import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppointmentsController } from '../appointments/appointments.controller';
import { AdminStaffController, StaffController } from '../staff/staff.controller';
import { UsersController } from '../users/users.controller';
import { RoleNames } from '../users/role.entity';
import { RolesGuard } from './roles.guard';

const users = {
  administrator: { id: 1, fullName: 'Admin', email: 'a@uni.edu', role: RoleNames.ADMIN },
  staff: { id: 2, fullName: 'Staff', email: 's@uni.edu', role: RoleNames.STAFF },
  student: { id: 3, fullName: 'Student', email: 'st@uni.edu', role: RoleNames.STUDENT },
};

/** Runs the real RolesGuard for one controller method as the given user. */
function guardAllows(controller: abstract new (...args: never[]) => object, method: string, user: unknown | undefined) {
  const context = {
    getClass: () => controller,
    getHandler: () => controller.prototype[method],
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
  return new RolesGuard(new Reflector()).canActivate(context);
}

type Route = [string, abstract new (...args: never[]) => object, string, string[]];
const ADMIN = [RoleNames.ADMIN];
const STAFF = [RoleNames.STAFF];
const STUDENT = [RoleNames.STUDENT];

// Each protected endpoint and the roles that may call it.
const routes: Route[] = [
  ['admin users: list', UsersController, 'findAll', ADMIN],
  ['admin users: create', UsersController, 'create', ADMIN],
  ['admin users: change role', UsersController, 'changeRole', ADMIN],
  ['admin users: change status', UsersController, 'changeStatus', ADMIN],
  ['admin users: delete', UsersController, 'remove', ADMIN],
  ['admin staff: create profile', AdminStaffController, 'create', ADMIN],
  ['admin staff: delete profile', AdminStaffController, 'remove', ADMIN],
  ['staff: own schedule', StaffController, 'schedule', STAFF],
  ['staff: add working hours', StaffController, 'addHours', STAFF],
  ['staff: add unavailable period', StaffController, 'addPeriod', STAFF],
  ['staff directory: search', StaffController, 'list', [RoleNames.STUDENT, RoleNames.ADMIN]],
  ['staff directory: profile', StaffController, 'get', [RoleNames.STUDENT, RoleNames.ADMIN]],
  ['staff availability', StaffController, 'availability', STUDENT],
  ['appointments: book', AppointmentsController, 'book', STUDENT],
  ['appointments: my list', AppointmentsController, 'mine', STUDENT],
  ['appointments: staff requests', AppointmentsController, 'requests', STAFF],
  ['appointments: scheduled', AppointmentsController, 'scheduled', STAFF],
  ['appointments: accept', AppointmentsController, 'accept', STAFF],
  ['appointments: reject', AppointmentsController, 'reject', STAFF],
  ['appointments: cancel', AppointmentsController, 'cancel', [RoleNames.STUDENT, RoleNames.STAFF]],
];

describe('Role-based access control matrix', () => {
  const roleKeys = Object.keys(users) as (keyof typeof users)[];

  for (const [name, controller, method, allowedRoles] of routes) {
    describe(name, () => {
      for (const key of roleKeys) {
        const expected = allowedRoles.includes(users[key].role);
        it(`${expected ? 'allows' : 'denies'} ${key}`, () => {
          expect(guardAllows(controller, method, users[key])).toBe(expected);
        });
      }

      it('denies a request with no authenticated user', () => {
        expect(guardAllows(controller, method, undefined)).toBe(false);
      });
    });
  }

  it('lets any authenticated user through an endpoint with no role requirement', () => {
    class Open { open() { return 'ok'; } }
    expect(guardAllows(Open, 'open', users.student)).toBe(true);
  });
});

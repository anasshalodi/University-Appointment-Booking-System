import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FakeDatabase } from '../test-helpers/fake-database';
import { Role, RoleNames } from '../users/role.entity';
import { permissionCatalog, PermissionNames } from './permission-catalog';
import { Permission, RolePermission } from './permission.entity';
import { PermissionsGuard, RequirePermission } from './permissions.guard';
import { PermissionsService } from './permissions.service';

async function setup() {
  const db = new FakeDatabase();
  db.seed(Role, [{ id: 1, name: RoleNames.STUDENT }, { id: 2, name: RoleNames.STAFF }, { id: 3, name: RoleNames.ADMIN }]);
  const service = new PermissionsService(
    db.repository<Permission>(Permission), db.repository<RolePermission>(RolePermission), db.repository<Role>(Role),
  );
  await service.onApplicationBootstrap();
  const idOf = (name: string) => db.rows(Permission).find(p => p.name === name)!.id as number;
  return { db, service, idOf };
}

describe('PermissionsService', () => {
  it('gives every role its default permissions on first start', async () => {
    const { db, service } = await setup();

    expect(db.rows(Permission)).toHaveLength(permissionCatalog.length);
    await expect(service.roleHasAny(RoleNames.STUDENT, [PermissionNames.BOOK])).resolves.toBe(true);
    await expect(service.roleHasAny(RoleNames.STUDENT, [PermissionNames.MANAGE_USERS])).resolves.toBe(false);
  });

  it("keeps an administrator's changes after a restart", async () => {
    const { service } = await setup();
    await service.setForRole(1, []);

    await service.onApplicationBootstrap();

    await expect(service.roleHasAny(RoleNames.STUDENT, [PermissionNames.BOOK])).resolves.toBe(false);
  });

  it('replaces the permissions of one role only', async () => {
    const { service, idOf } = await setup();

    await service.setForRole(1, [idOf(PermissionNames.BOOK)]);

    await expect(service.roleHasAny(RoleNames.STUDENT, [PermissionNames.CANCEL])).resolves.toBe(false);
    await expect(service.roleHasAny(RoleNames.STAFF, [PermissionNames.CANCEL])).resolves.toBe(true);
  });

  it('never gives a role access to another role\'s features', async () => {
    const { service, idOf } = await setup();
    await expect(service.setForRole(1, [idOf(PermissionNames.MANAGE_USERS)])).rejects.toThrow(BadRequestException);
  });

  it('refuses unknown roles and permissions, and changes to administrators', async () => {
    const { service } = await setup();
    await expect(service.setForRole(99, [])).rejects.toThrow(NotFoundException);
    await expect(service.setForRole(1, [999])).rejects.toThrow(NotFoundException);
    await expect(service.setForRole(3, [])).rejects.toThrow(BadRequestException);
  });
});

describe('PermissionsGuard', () => {
  class Routes {
    @RequirePermission(PermissionNames.BOOK) book() { return true; }
    open() { return true; }
  }
  const run = (service: PermissionsService, method: 'book' | 'open', role: string) =>
    new PermissionsGuard(new Reflector(), service).canActivate({
      getClass: () => Routes,
      getHandler: () => Routes.prototype[method],
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    } as never);

  it('allows a role that has the permission and blocks one that does not', async () => {
    const { service } = await setup();
    await expect(run(service, 'book', RoleNames.STUDENT)).resolves.toBe(true);
    await expect(run(service, 'book', RoleNames.STAFF)).rejects.toThrow(ForbiddenException);
  });

  it('ignores endpoints that require no permission', async () => {
    const { service } = await setup();
    await expect(run(service, 'open', RoleNames.STAFF)).resolves.toBe(true);
  });
});

import {
  BadRequestException, ConflictException, InternalServerErrorException, NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { QueryFailedError } from 'typeorm';
import { FakeDatabase } from '../test-helpers/fake-database';
import { Role, RoleNames } from './role.entity';
import { User } from './user.entity';
import { UsersService } from './users.service';

const dbError = (code: string) =>
  new QueryFailedError('UPDATE', [], Object.assign(new Error('database error'), { code }));

function setup() {
  const db = new FakeDatabase([[User, 'email'], [Role, 'name']]);
  db.seed(Role, [
    { id: 1, name: RoleNames.STUDENT },
    { id: 2, name: RoleNames.STAFF },
    { id: 3, name: RoleNames.ADMIN },
  ]);
  db.seed(User, [{
    id: 1, fullName: 'Root Admin', email: 'admin@uni.edu', passwordHash: 'hash', isActive: true, role: { id: 3, name: RoleNames.ADMIN },
  }]);
  const users = db.repository<User>(User);
  const roles = db.repository<Role>(Role);
  return { db, users, roles, service: new UsersService(users, roles) };
}

const newUser = { fullName: 'Dr Ali', email: 'Ali@Uni.edu', password: 'Passw0rd!', roleId: 2 };

describe('UsersService', () => {
  it('creates an account with an existing role and stores only a bcrypt hash', async () => {
    const { service, db } = setup();

    const created = await service.create(newUser);

    expect(created).toMatchObject({ id: 2, fullName: 'Dr Ali', email: 'ali@uni.edu', isActive: true });
    expect(created.role.name).toBe(RoleNames.STAFF);
    expect(created).not.toHaveProperty('passwordHash');
    const stored = db.rows(User).find(row => row.id === 2)!;
    expect(stored.passwordHash).not.toBe(newUser.password);
    expect(await bcrypt.compare(newUser.password, stored.passwordHash)).toBe(true);
  });

  it('rejects an invalid role ID when creating a user', async () => {
    const { service } = setup();
    await expect(service.create({ ...newUser, roleId: 99 })).rejects.toThrow(new NotFoundException('Role not found'));
  });

  it('rejects a duplicate email when creating a user', async () => {
    const { service } = setup();
    await expect(service.create({ ...newUser, email: 'ADMIN@uni.edu' }))
      .rejects.toThrow(new ConflictException('An account with this email already exists'));
  });

  it('lists users and retrieves one user without the password hash', async () => {
    const { service } = setup();

    const all = await service.findAll();
    expect(all).toHaveLength(1);
    expect(all[0]).not.toHaveProperty('passwordHash');
    await expect(service.findOne(1)).resolves.toMatchObject({ id: 1, email: 'admin@uni.edu' });
    await expect(service.findOne(42)).rejects.toThrow(new NotFoundException('User not found'));
  });

  it('updates the name and lowercases the email', async () => {
    const { service } = setup();
    await service.create(newUser);

    await expect(service.update(2, { fullName: 'Dr Ali Saleh', email: 'ALI.SALEH@uni.edu' }))
      .resolves.toMatchObject({ fullName: 'Dr Ali Saleh', email: 'ali.saleh@uni.edu' });
  });

  it('rejects an update with no fields', async () => {
    const { service } = setup();
    await expect(service.update(1, {})).rejects.toThrow(BadRequestException);
  });

  it('rejects changing an email to one that already exists', async () => {
    const { service } = setup();
    await service.create(newUser);

    await expect(service.update(2, { email: 'admin@uni.edu' }))
      .rejects.toThrow(new ConflictException('An account with this email already exists'));
  });

  it('assigns an existing role to a user', async () => {
    const { service } = setup();
    await service.create(newUser);

    await expect(service.changeRole(2, 1, 1)).resolves.toMatchObject({ role: { name: RoleNames.STUDENT } });
  });

  it('rejects an invalid role ID when changing a role', async () => {
    const { service } = setup();
    await service.create(newUser);

    await expect(service.changeRole(2, 99, 1)).rejects.toThrow(new NotFoundException('Role not found'));
  });

  it('prevents an administrator from changing their own role', async () => {
    const { service } = setup();
    await expect(service.changeRole(1, 1, 1)).rejects.toThrow(new BadRequestException('You cannot change your own role'));
  });

  it('deactivates and reactivates another account', async () => {
    const { service } = setup();
    await service.create(newUser);

    await expect(service.changeStatus(2, false, 1)).resolves.toMatchObject({ isActive: false });
    await expect(service.changeStatus(2, true, 1)).resolves.toMatchObject({ isActive: true });
  });

  it('prevents an administrator from disabling themselves', async () => {
    const { service } = setup();
    await expect(service.changeStatus(1, false, 1))
      .rejects.toThrow(new BadRequestException('You cannot disable yourself'));
  });

  it('deletes another account and reports a missing one', async () => {
    const { service, db } = setup();
    await service.create(newUser);

    await service.remove(2, 1);
    expect(db.rows(User).map(row => row.id)).toEqual([1]);
    await expect(service.remove(2, 1)).rejects.toThrow(new NotFoundException('User not found'));
  });

  it('prevents an administrator from deleting themselves', async () => {
    const { service } = setup();
    await expect(service.remove(1, 1)).rejects.toThrow(new BadRequestException('You cannot delete yourself'));
  });

  it('returns a conflict when the account still has appointment history', async () => {
    const { service, users } = setup();
    await service.create(newUser);
    jest.spyOn(users, 'delete').mockRejectedValueOnce(dbError('23503'));

    await expect(service.remove(2, 1)).rejects.toThrow(ConflictException);
  });

  it('registers a student with the Student role, found by name', async () => {
    const { service } = setup();

    const student = await service.registerStudent({ fullName: 'Lina Haddad', email: 'lina@uni.edu', password: 'Passw0rd!' });

    expect(student.role.name).toBe(RoleNames.STUDENT);
  });

  it('fails clearly when the Student role is missing from the database', async () => {
    const db = new FakeDatabase();
    const service = new UsersService(db.repository<User>(User), db.repository<Role>(Role));

    await expect(service.registerStudent({ fullName: 'Lina Haddad', email: 'lina@uni.edu', password: 'Passw0rd!' }))
      .rejects.toThrow(InternalServerErrorException);
  });
});

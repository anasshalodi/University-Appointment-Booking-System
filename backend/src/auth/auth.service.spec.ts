import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { FakeDatabase } from '../test-helpers/fake-database';
import { Role, RoleNames } from '../users/role.entity';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

const SECRET = 'unit-test-secret';
const PASSWORD = 'Passw0rd!';

function setup() {
  const db = new FakeDatabase([[User, 'email'], [Role, 'name']]);
  db.seed(Role, [
    { id: 1, name: RoleNames.STUDENT },
    { id: 2, name: RoleNames.STAFF },
    { id: 3, name: RoleNames.ADMIN },
  ]);
  const users = db.repository<User>(User);
  const accounts = new UsersService(users, db.repository<Role>(Role));
  const jwt = new JwtService({ secret: SECRET });
  const auth = new AuthService(users, accounts, jwt);
  return { db, auth, jwt, users };
}

const student = { fullName: 'Lina Haddad', email: 'Lina@Uni.edu', password: PASSWORD };

describe('AuthService', () => {
  it('registers a student, returns a signed token and stores a bcrypt hash', async () => {
    const { auth, jwt, db } = setup();

    const result = await auth.register(student);

    expect(result.message).toBe('Authentication successful');
    expect(result.user).toEqual({ user_id: 1, full_name: 'Lina Haddad', email: 'lina@uni.edu', role: RoleNames.STUDENT });
    expect(jwt.verify(result.access_token, { secret: SECRET })).toMatchObject({ sub: 1, email: 'lina@uni.edu' });

    const [stored] = db.rows(User);
    expect(stored.passwordHash).not.toBe(PASSWORD);
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
    expect(await bcrypt.compare(PASSWORD, stored.passwordHash)).toBe(true);
  });

  it('rejects a duplicate email, ignoring letter case', async () => {
    const { auth } = setup();
    await auth.register(student);

    await expect(auth.register({ ...student, email: 'LINA@uni.edu' }))
      .rejects.toThrow(new ConflictException('An account with this email already exists'));
  });

  it('logs in with the correct password', async () => {
    const { auth, jwt } = setup();
    await auth.register(student);

    const result = await auth.login({ email: 'lina@uni.edu', password: PASSWORD });

    expect(jwt.verify(result.access_token, { secret: SECRET })).toMatchObject({ sub: 1 });
    expect(result.user.role).toBe(RoleNames.STUDENT);
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a wrong password with the generic message', async () => {
    const { auth } = setup();
    await auth.register(student);

    await expect(auth.login({ email: student.email, password: 'WrongPass1' }))
      .rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rejects an unknown email with the same generic message', async () => {
    const { auth } = setup();

    await expect(auth.login({ email: 'nobody@uni.edu', password: PASSWORD }))
      .rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rejects a correct password for a disabled account', async () => {
    const { auth, users } = setup();
    await auth.register(student);
    await users.update({ id: 1 }, { isActive: false });

    await expect(auth.login({ email: student.email, password: PASSWORD }))
      .rejects.toThrow(UnauthorizedException);
  });
});

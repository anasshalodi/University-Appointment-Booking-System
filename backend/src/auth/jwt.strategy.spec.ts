import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FakeDatabase } from '../test-helpers/fake-database';
import { Role, RoleNames } from '../users/role.entity';
import { User } from '../users/user.entity';
import { JwtStrategy } from './jwt.strategy';

function setup(isActive: boolean) {
  const db = new FakeDatabase();
  db.seed(Role, [{ id: 1, name: RoleNames.STAFF }]);
  db.seed(User, [{
    id: 5, fullName: 'Dr Ali', email: 'ali@uni.edu', passwordHash: 'x', isActive, role: { id: 1, name: RoleNames.STAFF },
  }]);
  const config = { getOrThrow: () => 'unit-test-secret' } as unknown as ConfigService;
  return new JwtStrategy(config, db.repository<User>(User));
}

describe('JwtStrategy', () => {
  it('returns the current user and role for a valid token', async () => {
    await expect(setup(true).validate({ sub: 5, email: 'ali@uni.edu' })).resolves.toEqual({
      id: 5, fullName: 'Dr Ali', email: 'ali@uni.edu', role: RoleNames.STAFF,
    });
  });

  it('rejects a token for a deactivated account', async () => {
    await expect(setup(false).validate({ sub: 5, email: 'ali@uni.edu' })).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a token for an account that no longer exists', async () => {
    await expect(setup(true).validate({ sub: 99, email: 'gone@uni.edu' })).rejects.toThrow(UnauthorizedException);
  });

  it.each([0, -1, 1.5])('rejects a malformed subject claim (%p)', async sub => {
    await expect(setup(true).validate({ sub, email: 'ali@uni.edu' })).rejects.toThrow(UnauthorizedException);
  });
});

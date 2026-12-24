import { ConflictException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { FakeDatabase } from '../test-helpers/fake-database';
import { User } from '../users/user.entity';
import { StaffProfile } from './staff-profile.entity';
import { StaffService } from './staff.service';

function setup() {
  const db = new FakeDatabase();
  db.seed(StaffProfile, [{ staff_id: 2, department: 'Physics', office_location: 'B15' }]);
  const profiles = db.repository<StaffProfile>(StaffProfile);
  return { db, profiles, service: new StaffService(profiles, db.repository<User>(User)) };
}

describe('StaffService.remove', () => {
  it('removes a staff profile', async () => {
    const { service, db } = setup();

    await service.remove(2);

    expect(db.rows(StaffProfile)).toHaveLength(0);
  });

  it('reports a missing profile', async () => {
    const { service } = setup();
    await expect(service.remove(99)).rejects.toThrow(new NotFoundException('Staff profile not found'));
  });

  it('returns a conflict instead of a database error when appointments reference the profile', async () => {
    const { service, profiles } = setup();
    const foreignKeyError = new QueryFailedError('DELETE', [], Object.assign(new Error('fk'), { code: '23503' }));
    jest.spyOn(profiles, 'delete').mockRejectedValueOnce(foreignKeyError);

    await expect(service.remove(2)).rejects.toThrow(ConflictException);
  });
});

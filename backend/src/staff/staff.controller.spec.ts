import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { AuthenticatedUser } from '../auth/current-user.decorator';
import { RoleNames } from '../users/role.entity';
import { PeriodDto, WorkingHourDto } from './staff.dto';
import { ScheduleService } from './schedule.service';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

const staffUser: AuthenticatedUser = { id: 2, fullName: 'Dr Ali', email: 'ali@uni.edu', role: RoleNames.STAFF };
const hours = { day_of_week: 'Monday', start_time: '09:00', end_time: '12:00' };
const period = { start_datetime: '2027-01-04T10:00:00', end_datetime: '2027-01-04T11:00:00' };

function setup() {
  const schedules = {
    schedule: jest.fn(), saveHours: jest.fn(), removeHours: jest.fn(),
    savePeriod: jest.fn(), removePeriod: jest.fn(), availability: jest.fn(),
  };
  const controller = new StaffController({} as StaffService, schedules as unknown as ScheduleService);
  return { controller, schedules };
}

describe('StaffController schedule ownership', () => {
  it('always acts on the signed-in staff member, never on an ID from the request', () => {
    const { controller, schedules } = setup();

    controller.schedule(staffUser);
    controller.addHours(staffUser, hours);
    controller.editHours(staffUser, 7, hours);
    controller.deleteHours(staffUser, 7);
    controller.addPeriod(staffUser, period);
    controller.editPeriod(staffUser, 4, period);
    controller.deletePeriod(staffUser, 4);

    expect(schedules.schedule).toHaveBeenCalledWith(2);
    expect(schedules.saveHours).toHaveBeenNthCalledWith(1, 2, hours);
    expect(schedules.saveHours).toHaveBeenNthCalledWith(2, 2, hours, 7);
    expect(schedules.removeHours).toHaveBeenCalledWith(2, 7);
    expect(schedules.savePeriod).toHaveBeenNthCalledWith(1, 2, period);
    expect(schedules.savePeriod).toHaveBeenNthCalledWith(2, 2, period, 4);
    expect(schedules.removePeriod).toHaveBeenCalledWith(2, 4);
  });

  it('rejects a staff_id in a schedule request body', async () => {
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
    const body = (metatype: ArgumentMetadata['metatype']): ArgumentMetadata => ({ type: 'body', metatype });

    await expect(pipe.transform({ ...hours, staff_id: 3 }, body(WorkingHourDto))).rejects.toThrow();
    await expect(pipe.transform({ ...period, staff_id: 3 }, body(PeriodDto))).rejects.toThrow();
  });
});

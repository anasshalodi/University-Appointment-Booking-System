import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesGuard } from '../auth/roles.guard';
import { Appointment } from '../appointments/appointment.entity';
import { User } from '../users/user.entity';
import { SettingsModule } from '../settings/settings.module';
import { StaffProfile } from './staff-profile.entity';
import { WorkingHour } from './working-hour.entity';
import { UnavailablePeriod } from './unavailable-period.entity';
import { StaffController, AdminStaffController } from './staff.controller';
import { StaffService } from './staff.service';
import { ScheduleService } from './schedule.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, StaffProfile, WorkingHour, UnavailablePeriod, Appointment]), SettingsModule],
  controllers: [StaffController, AdminStaffController],
  providers: [StaffService, ScheduleService, RolesGuard],
  exports: [StaffService],
})
export class StaffModule {}

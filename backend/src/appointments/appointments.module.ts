import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesGuard } from '../auth/roles.guard';
import { StaffModule } from '../staff/staff.module';
import { Appointment } from './appointment.entity';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { SettingsModule } from '../settings/settings.module';
import { NotificationsModule } from '../notifications/notifications.module';


@Module({
  imports: [TypeOrmModule.forFeature([Appointment]), StaffModule, NotificationsModule, SettingsModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, RolesGuard],
})
export class AppointmentsModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesGuard } from '../auth/roles.guard';
import { StaffModule } from '../staff/staff.module';
import { Appointment } from './appointment.entity';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Appointment]), StaffModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, RolesGuard],
})
export class AppointmentsModule {}

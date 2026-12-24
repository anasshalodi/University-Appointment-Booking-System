import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DateTime } from 'luxon';
import { EntityManager, In, LessThan, MoreThan, Repository } from 'typeorm';
import { AuthenticatedUser } from '../auth/current-user.decorator';
import { StaffProfile } from '../staff/staff-profile.entity';
import { StaffService } from '../staff/staff.service';
import { UnavailablePeriod } from '../staff/unavailable-period.entity';
import { WorkingHour } from '../staff/working-hour.entity';
import { RoleNames } from '../users/role.entity';
import { BookAppointmentDto } from './appointment.dto';
import { Appointment, AppointmentStatus } from './appointment.entity';
import { NotificationsService } from '../notifications/notifications.service';

const zone = 'Asia/Hebron';
const slotMinutes = 30;
const activeStatuses = [AppointmentStatus.PENDING, AppointmentStatus.ACCEPTED];

@Injectable()
export class AppointmentsService {
  constructor(
  private staff: StaffService,
  private notifications: NotificationsService,
  @InjectRepository(Appointment) private appointments: Repository<Appointment>,
) { }


  async book(student: AuthenticatedUser, dto: BookAppointmentDto) {
    const start = DateTime.fromISO(dto.start_datetime, { zone });
    const end = DateTime.fromISO(dto.end_datetime, { zone });
    if (!start.isValid || !end.isValid) throw new BadRequestException('Expected valid ISO date-times');
    if (start.toMillis() <= DateTime.now().toMillis()) {
      throw new BadRequestException('Appointments cannot be booked in the past');
    }
    if (end.diff(start, 'minutes').minutes !== slotMinutes) {
      throw new BadRequestException(`Appointments must last exactly ${slotMinutes} minutes`);
    }
    await this.staff.get(dto.staff_id); // 404 unless this is an active academic staff member

    const appointment = await this.appointments.manager.transaction(async manager => {      // Lock the staff row (the same lock Part 4 uses for schedule edits) and the student row,
      // so simultaneous requests for one staff member or one student are checked one at a time.
      await manager.findOne(StaffProfile, {
        where: { staff_id: dto.staff_id }, lock: { mode: 'pessimistic_write' },
      });
      await manager.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [student.id]);

      await this.assertWithinWorkingHours(manager, dto.staff_id, start, end);

      const startDate = start.toJSDate();
      const endDate = end.toJSDate();
      const overlapping = { start_datetime: LessThan(endDate), end_datetime: MoreThan(startDate) };

      if (await manager.existsBy(UnavailablePeriod, { staff_id: dto.staff_id, ...overlapping })) {
        throw new ConflictException('The staff member is unavailable at this time');
      }
      if (await manager.existsBy(Appointment, {
        student_id: student.id, staff_id: dto.staff_id, start_datetime: startDate, status: In(activeStatuses),
      })) {
        throw new ConflictException('You have already requested this appointment');
      }
      if (await manager.existsBy(Appointment, {
        staff_id: dto.staff_id, status: In(activeStatuses), ...overlapping,
      })) {
        throw new ConflictException('This time slot is already booked');
      }
      if (await manager.existsBy(Appointment, {
        student_id: student.id, status: In(activeStatuses), ...overlapping,
      })) {
        throw new ConflictException('You already have an appointment at this time');
      }

      const appointment = await manager.save(manager.create(Appointment, {
        student_id: student.id,
        staff_id: dto.staff_id,
        start_datetime: startDate,
        end_datetime: endDate,
        status: AppointmentStatus.PENDING,
      }));
      return appointment;
    });

    await this.notifications.create(
      appointment.staff_id,
      appointment.appointment_id,
      'You have a new appointment request.',
    );

    return appointment;
  }
  mine(student_id: number) {
    return this.appointments.find({ where: { student_id }, order: { start_datetime: 'ASC' } });
  }

  requests(staff_id: number) {
    return this.appointments.find({ where: { staff_id }, order: { start_datetime: 'ASC' } });
  }

  scheduled(staff_id: number) {
    return this.appointments.find({
      where: { staff_id, status: AppointmentStatus.ACCEPTED }, order: { start_datetime: 'ASC' },
    });
  }

  accept(staff: AuthenticatedUser, id: number) {
    return this.changeStatus(id, 'staff_id', staff.id, [AppointmentStatus.PENDING], AppointmentStatus.ACCEPTED);
  }

  reject(staff: AuthenticatedUser, id: number) {
    return this.changeStatus(id, 'staff_id', staff.id, [AppointmentStatus.PENDING], AppointmentStatus.REJECTED);
  }

  // Students may cancel pending or accepted appointments; staff may cancel accepted ones.
  cancel(user: AuthenticatedUser, id: number) {
    if (user.role === RoleNames.STUDENT) {
      return this.changeStatus(id, 'student_id', user.id, activeStatuses, AppointmentStatus.CANCELLED);
    }
    return this.changeStatus(id, 'staff_id', user.id, [AppointmentStatus.ACCEPTED], AppointmentStatus.CANCELLED);
  }


  private async changeStatus(
    id: number,
    owner: 'student_id' | 'staff_id',
    userId: number,
    allowedFrom: AppointmentStatus[],
    to: AppointmentStatus,
  ) {
    const appointment = await this.appointments.findOneBy({
      appointment_id: id,
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    if (appointment[owner] !== userId) {
      throw new ForbiddenException('You can only manage your own appointments');
    }

    if (!allowedFrom.includes(appointment.status)) {
      throw new ConflictException(
        `A ${appointment.status} appointment cannot be changed to ${to}`,
      );
    }

    const result = await this.appointments.update(
      { appointment_id: id, status: In(allowedFrom) },
      { status: to },
    );

    if (!result.affected) {
      throw new ConflictException(
        'The appointment was changed by another request. Refresh and try again',
      );
    }

    const updatedAppointment = await this.appointments.findOneByOrFail({
      appointment_id: id,
    });

    // Determine who should receive the notification.
    const recipientId =
      owner === 'student_id'
        ? updatedAppointment.staff_id
        : updatedAppointment.student_id;

    let message: string;

    if (to === AppointmentStatus.ACCEPTED) {
      message = 'Your appointment request was accepted.';
    } else if (to === AppointmentStatus.REJECTED) {
      message = 'Your appointment request was rejected.';
    } else if (owner === 'student_id') {
      message = 'A student cancelled an appointment.';
    } else {
      message = 'Your appointment was cancelled by the academic staff member.';
    }

    await this.notifications.create(
      recipientId,
      updatedAppointment.appointment_id,
      message,
    );

    return updatedAppointment;
  }


  private async assertWithinWorkingHours(manager: EntityManager, staff_id: number, start: DateTime, end: DateTime) {
    const local = start.setZone(zone);
    const date = local.toISODate();
    const hours = await manager.findBy(WorkingHour, {
      staff_id, day_of_week: local.setLocale('en').toFormat('cccc'),
    });
    // A slot must fit inside one working period and start on its 30-minute grid, as availability does.
    const fits = hours.some(hour => {
      const open = DateTime.fromISO(`${date}T${hour.start_time}`, { zone });
      const close = DateTime.fromISO(`${date}T${hour.end_time}`, { zone });
      const offset = start.diff(open, 'minutes').minutes;
      return start.toMillis() >= open.toMillis() && end.toMillis() <= close.toMillis() && offset % slotMinutes === 0;
    });
    if (!fits) throw new BadRequestException('The appointment must fall on a 30-minute slot within working hours');
  }
}

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DateTime } from 'luxon';
import { EntityManager, In, LessThan, MoreThan, Repository } from 'typeorm';
import { Appointment, AppointmentStatus } from '../appointments/appointment.entity';
import { SettingsService } from '../settings/settings.service';
import { StaffProfile } from './staff-profile.entity';
import { StaffService } from './staff.service';
import { PeriodDto, WorkingHourDto } from './staff.dto';
import { UnavailablePeriod } from './unavailable-period.entity';
import { WorkingHour } from './working-hour.entity';
import { fitsWorkingHours } from './working-time';

const zone = 'Asia/Hebron';

@Injectable()
export class ScheduleService {
  constructor(
    private staff: StaffService,
    @InjectRepository(WorkingHour) private hours: Repository<WorkingHour>,
    @InjectRepository(UnavailablePeriod) private periods: Repository<UnavailablePeriod>,
    @InjectRepository(Appointment) private appointments: Repository<Appointment>,
    private settings: SettingsService,
  ) {}

  async schedule(staff_id: number) {
    await this.staff.get(staff_id);
    const working_hours = await this.hours.findBy({ staff_id });
    const unavailable_periods = await this.periods.find({
      where: { staff_id }, order: { start_datetime: 'ASC' },
    });
    return { working_hours, unavailable_periods };
  }

  async saveHours(staff_id: number, dto: WorkingHourDto, id?: number) {
    if (dto.start_time >= dto.end_time) throw new BadRequestException('Invalid working hours');

    // Serialize edits for one staff member so simultaneous requests cannot overlap.
    return this.withLockedSchedule(staff_id, async manager => {
      const hours = manager.getRepository(WorkingHour);
      const existing = id === undefined ? null : await hours.findOneBy({ id, staff_id });
      if (id !== undefined && !existing) {
        throw new NotFoundException('Working hours not found');
      }
      const conflicts = await hours.findBy({
        staff_id, day_of_week: dto.day_of_week,
        start_time: LessThan(dto.end_time), end_time: MoreThan(dto.start_time),
      });
      if (conflicts.some(hour => hour.id !== id)) {
        throw new ConflictException('Working hours overlap');
      }
      const replacement = hours.create({ id, staff_id, ...dto });
      if (existing) await this.ensureAppointmentsStayCovered(manager, existing, replacement);
      return hours.save(replacement);
    });
  }

  async savePeriod(staff_id: number, dto: PeriodDto, id?: number) {
    await this.staff.get(staff_id);
    const start_datetime = DateTime.fromISO(dto.start_datetime, { zone }).toJSDate();
    const end_datetime = DateTime.fromISO(dto.end_datetime, { zone }).toJSDate();
    if (!(start_datetime < end_datetime)) throw new BadRequestException('Invalid blocked period');
    const data = { start_datetime, end_datetime, reason: dto.reason ?? '' };

    return this.withLockedSchedule(staff_id, async manager => {
      const periods = manager.getRepository(UnavailablePeriod);
      if (id !== undefined && !await periods.existsBy({ id, staff_id })) {
        throw new NotFoundException('Blocked period not found');
      }
      const active = await this.activeAppointments(manager, staff_id);
      if (active.some(a => a.start_datetime < end_datetime && a.end_datetime > start_datetime)) {
        throw new ConflictException('You have a pending or accepted appointment at this time. Reject or cancel it first');
      }
      if (id === undefined) return periods.save(periods.create({ staff_id, ...data }));
      await periods.update({ id, staff_id }, data);
      return { id, staff_id, ...data };
    });
  }

  async removeHours(staff_id: number, id: number) {
    await this.withLockedSchedule(staff_id, async manager => {
      const hours = manager.getRepository(WorkingHour);
      const existing = await hours.findOneBy({ staff_id, id });
      if (!existing) throw new NotFoundException('Working hours not found');
      await this.ensureAppointmentsStayCovered(manager, existing);
      await hours.delete({ staff_id, id });
    });
  }

  private withLockedSchedule<T>(staff_id: number, work: (manager: EntityManager) => Promise<T>) {
    return this.hours.manager.transaction(async manager => {
      const profile = await manager.findOne(StaffProfile, {
        where: { staff_id }, lock: { mode: 'pessimistic_write' },
      });
      if (!profile) throw new NotFoundException('Staff profile not found');
      return work(manager);
    });
  }

  private async ensureAppointmentsStayCovered(
    manager: EntityManager,
    existing: WorkingHour,
    replacement?: WorkingHour,
  ) {
    const { staff_id } = existing;
    const remaining = (await manager.findBy(WorkingHour, { staff_id }))
      .filter(hour => hour.id !== existing.id);
    if (replacement) remaining.push(replacement);

    for (const { start_datetime: start, end_datetime: end } of await this.activeAppointments(manager, staff_id)) {
      if (fitsWorkingHours([existing], start, end) && !fitsWorkingHours(remaining, start, end)) {
        throw new ConflictException('Working hours cannot leave a pending or accepted appointment outside the schedule');
      }
    }
  }

  // Pending requests also reserve time and may be accepted at any moment.
  private activeAppointments(manager: EntityManager, staff_id: number) {
    return manager.findBy(Appointment, {
      staff_id,
      status: In([AppointmentStatus.PENDING, AppointmentStatus.ACCEPTED]),
      end_datetime: MoreThan(DateTime.now().toJSDate()),
    });
  }

  async removePeriod(staff_id: number, id: number) {
    const result = await this.periods.delete({ staff_id, id });
    if (!result.affected) throw new NotFoundException('Blocked period not found');
  }

  async availability(staff_id: number, date?: string) {
    await this.staff.get(staff_id);
    const now = DateTime.now().setZone(zone);
    const first = date === undefined ? now.startOf('day') : DateTime.fromISO(date, { zone });
    if (!first.isValid || (date !== undefined && first.toISODate() !== date)) {
      throw new BadRequestException('Expected a valid YYYY-MM-DD date');
    }
    const { slot_minutes: slotMinutes, booking_window_days } = await this.settings.get();
    const windowEnd = now.startOf('day').plus({ days: booking_window_days });
    if (first >= windowEnd) return [];
    const limit = date ? first.plus({ days: 1 }) : windowEnd;
    const hours = await this.hours.find({ where: { staff_id }, order: { start_time: 'ASC' } });
    const blocked = await this.periods.findBy({
      staff_id, start_datetime: LessThan(limit.toJSDate()), end_datetime: MoreThan(first.toJSDate()),
    });
    // Pending and Accepted appointments block availability; Rejected and Cancelled ones do not.
    const booked = await this.appointments.findBy({
      staff_id,
      status: In([AppointmentStatus.PENDING, AppointmentStatus.ACCEPTED]),
      start_datetime: LessThan(limit.toJSDate()),
      end_datetime: MoreThan(first.toJSDate()),
    });
    const slots: { start_datetime: string; end_datetime: string }[] = [];
    for (let day = first; day < limit; day = day.plus({ days: 1 })) {
      for (const hour of hours) {
        if (hour.day_of_week !== day.setLocale('en').weekdayLong) continue;
        const clock = (time: string) => DateTime.fromISO(day.toISODate() + 'T' + time, { zone });
        const closing = clock(hour.end_time);
        let start = clock(hour.start_time);
        while (start.plus({ minutes: slotMinutes }) <= closing) {
          const end = start.plus({ minutes: slotMinutes });
          const busy = blocked.some(p => p.start_datetime < end.toJSDate() && p.end_datetime > start.toJSDate())
            || booked.some(a => a.start_datetime < end.toJSDate() && a.end_datetime > start.toJSDate());
          if (start > now && !busy) {
            slots.push({ start_datetime: start.toJSDate().toISOString(), end_datetime: end.toJSDate().toISOString() });
          }
          start = end;
        }
      }
    }
    return slots;
  }
}

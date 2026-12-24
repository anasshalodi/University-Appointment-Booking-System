import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SystemSettings } from './system-settings.entity';

export type SettingsValues = Pick<SystemSettings, 'slot_minutes' | 'booking_window_days'>;

const defaults: SettingsValues = { slot_minutes: 30, booking_window_days: 7 };

@Injectable()
export class SettingsService {
  constructor(@InjectRepository(SystemSettings) private readonly settings: Repository<SystemSettings>) {}

  /** The defaults apply until an administrator saves the settings for the first time. */
  async get(): Promise<SettingsValues> {
    const row = await this.settings.findOneBy({ id: 1 });
    if (!row) return { ...defaults };
    return { slot_minutes: row.slot_minutes, booking_window_days: row.booking_window_days };
  }

  async update(values: SettingsValues) {
    await this.settings.save(this.settings.create({ id: 1, ...values }));
    return this.get();
  }
}

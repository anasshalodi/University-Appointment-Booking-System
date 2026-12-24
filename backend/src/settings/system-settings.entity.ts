import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Holds a single row, with id 1. */
@Entity('system_settings')
export class SystemSettings {
  @PrimaryColumn()
  id: number;

  @Column({ default: 30 })
  slot_minutes: number;

  @Column({ default: 7 })
  booking_window_days: number;
}

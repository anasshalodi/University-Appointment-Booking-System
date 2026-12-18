import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { StaffProfile } from './staff-profile.entity';

@Entity('unavailable_periods')
export class UnavailablePeriod {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  staff_id: number;

  @ManyToOne(() => StaffProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'staff_id' })
  staff: StaffProfile;

  @Column({ type: 'timestamptz' })
  start_datetime: Date;

  @Column({ type: 'timestamptz' })
  end_datetime: Date;

  @Column({ length: 180, default: '' })
  reason: string;
}

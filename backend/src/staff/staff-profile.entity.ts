import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { User } from '../users/user.entity';

@Entity('staff_profiles')
export class StaffProfile {
  @PrimaryColumn()
  staff_id: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'staff_id' })
  user: User;

  @Column({ length: 120 })
  department: string;

  @Column({ length: 120 })
  office_location: string;
}

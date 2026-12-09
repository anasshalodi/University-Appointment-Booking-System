import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export const RoleNames = {
  STUDENT: 'Student',
  STAFF: 'Academic Staff',
  ADMIN: 'Administrator',
} as const;

@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 60 })
  name: string;
}


import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';

import { User } from './user.entity';
import { Role, RoleNames } from './role.entity';
import { StaffProfile } from '../staff/staff-profile.entity';

@Injectable()
export class InitialDataSeederService implements OnModuleInit {
    constructor(
        @InjectRepository(User)
        private readonly users: Repository<User>,

        @InjectRepository(Role)
        private readonly roles: Repository<Role>,

        @InjectRepository(StaffProfile)
        private readonly staffProfiles: Repository<StaffProfile>,
    ) { }

    async onModuleInit() {
        const roleNames = Object.values(RoleNames);
        await this.roles.upsert(
            roleNames.map((name) => ({ name })),
            ['name'],
        );

        const [studentRole, staffRole, adminRole] = await Promise.all([
            this.roles.findOneByOrFail({ name: RoleNames.STUDENT }),
            this.roles.findOneByOrFail({ name: RoleNames.STAFF }),
            this.roles.findOneByOrFail({ name: RoleNames.ADMIN }),
        ]);

        const accounts = [
            {
                fullName: 'System Administrator',
                email: 'admin@uabs.local',
                password: 'Admin@12345',
                role: adminRole,
            },
            {
                fullName: 'Test Student',
                email: 'student.test@example.com',
                password: 'Student@12345',
                role: studentRole,
            },
            {
                fullName: 'Test Academic Staff',
                email: 'staff.test@example.com',
                password: 'Staff@12345',
                role: staffRole,
            },
        ];

        const savedUsers: User[] = [];

        for (const account of accounts) {
            let user = await this.users.findOneBy({ email: account.email });

            if (!user) {
                const passwordHash = await bcrypt.hash(account.password, 10);

                user = await this.users.save(
                    this.users.create({
                        fullName: account.fullName,
                        email: account.email,
                        passwordHash,
                        role: account.role,
                        isActive: true,
                    }),
                );
            }

            savedUsers.push(user);
        }

        const staffUser = savedUsers[2];
        const existingProfile = await this.staffProfiles.findOneBy({
            staff_id: staffUser.id,
        });

        if (!existingProfile) {
            await this.staffProfiles.save(
                this.staffProfiles.create({
                    staff_id: staffUser.id,
                    user: staffUser,
                    department: 'Computer Science',
                    office_location: 'Main Campus',
                }),
            );
        }
    }
}

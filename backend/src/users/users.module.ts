import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from './role.entity';
import { RolesSeederService } from './roles-seeder.service';
import { User } from './user.entity';
import { RolesGuard } from '../auth/roles.guard';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { StaffProfile } from '../staff/staff-profile.entity';
import { InitialDataSeederService } from './initial-data-seeder.service';

@Module({
imports: [TypeOrmModule.forFeature([User, Role, StaffProfile])],  controllers: [UsersController],
providers: [
  RolesSeederService,
  InitialDataSeederService,
  UsersService,
  RolesGuard,
],
  exports: [UsersService],
})
export class UsersModule {}

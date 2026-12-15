import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from './role.entity';
import { RolesSeederService } from './roles-seeder.service';
import { User } from './user.entity';
import { RolesGuard } from '../auth/roles.guard';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role])],
  controllers: [UsersController],
  providers: [RolesSeederService, UsersService, RolesGuard],
  exports: [UsersService],
})
export class UsersModule {}

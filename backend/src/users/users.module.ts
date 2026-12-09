import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from './role.entity';
import { RolesSeederService } from './roles-seeder.service';
import { User } from './user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role])],
  providers: [RolesSeederService],
})
export class UsersModule {}

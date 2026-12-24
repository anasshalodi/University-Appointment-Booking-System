import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesGuard } from '../auth/roles.guard';
import { Role } from '../users/role.entity';
import { Permission, RolePermission } from './permission.entity';
import { PermissionsController } from './permissions.controller';
import { PermissionsService } from './permissions.service';

// Global because PermissionsGuard is used by the controllers of every feature module.
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Permission, RolePermission, Role])],
  controllers: [PermissionsController],
  providers: [PermissionsService, RolesGuard],
  exports: [PermissionsService],
})
export class PermissionsModule {}

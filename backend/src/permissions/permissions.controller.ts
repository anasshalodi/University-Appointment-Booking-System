import { Body, Controller, Get, Param, ParseIntPipe, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RoleNames } from '../users/role.entity';
import { PermissionNames } from './permission-catalog';
import { PermissionsGuard, RequirePermission } from './permissions.guard';
import { SetPermissionsDto } from './permission.dto';
import { PermissionsService } from './permissions.service';

@Controller('admin')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.ADMIN)
@RequirePermission(PermissionNames.MANAGE_ROLES)
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get('permissions')
  list() {
    return this.permissions.list();
  }

  @Put('roles/:id/permissions')
  setForRole(@Param('id', ParseIntPipe) id: number, @Body() dto: SetPermissionsDto) {
    return this.permissions.setForRole(id, dto.permissionIds);
  }
}

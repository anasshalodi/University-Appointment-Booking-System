import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PermissionNames } from '../permissions/permission-catalog';
import { PermissionsGuard, RequirePermission } from '../permissions/permissions.guard';
import { RoleNames } from '../users/role.entity';
import { SettingsDto } from './settings.dto';
import { SettingsService } from './settings.service';

@Controller('admin/settings')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.ADMIN)
@RequirePermission(PermissionNames.MANAGE_SETTINGS)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get() {
    return this.settings.get();
  }

  @Put()
  update(@Body() dto: SettingsDto) {
    return this.settings.update(dto);
  }
}

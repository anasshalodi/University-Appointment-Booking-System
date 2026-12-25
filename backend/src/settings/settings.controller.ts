import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PermissionNames } from '../permissions/permission-catalog';
import { PermissionsGuard, RequirePermission } from '../permissions/permissions.guard';
import { RoleNames } from '../users/role.entity';
import { SettingsDto } from './settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('System Settings')
@ApiBearerAuth()
@Controller('admin/settings')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.ADMIN)
@RequirePermission(PermissionNames.MANAGE_SETTINGS)
export class SettingsController {
  constructor(private readonly settings: SettingsService) { }

  @Get()
  @ApiOperation({ summary: 'Get system settings' })
  @ApiResponse({ status: 200, description: 'System settings retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  get() {
    return this.settings.get();
  }

  @Put()
  @ApiOperation({ summary: 'Update system settings' })
  @ApiResponse({ status: 200, description: 'System settings updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid settings data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  update(@Body() dto: SettingsDto) {
    return this.settings.update(dto);
  }
}
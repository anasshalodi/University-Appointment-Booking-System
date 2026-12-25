import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RoleNames } from '../users/role.entity';
import { PermissionNames } from './permission-catalog';
import { PermissionsGuard, RequirePermission } from './permissions.guard';
import { SetPermissionsDto } from './permission.dto';
import { PermissionsService } from './permissions.service';

@ApiTags('Permissions & Roles')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.ADMIN)
@RequirePermission(PermissionNames.MANAGE_ROLES)
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get('permissions')
  @ApiOperation({ summary: 'Get the list of available permissions' })
  @ApiResponse({ status: 200, description: 'Permissions retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  list() {
    return this.permissions.list();
  }

  @Put('roles/:id/permissions')
  @ApiOperation({ summary: 'Set permissions for a specific role' })
  @ApiParam({ name: 'id', description: 'Role ID', example: 2 })
  @ApiResponse({ status: 200, description: 'Role permissions updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid permission data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  setForRole(@Param('id', ParseIntPipe) id: number, @Body() dto: SetPermissionsDto) {
    return this.permissions.setForRole(id, dto.permissionIds);
  }
}
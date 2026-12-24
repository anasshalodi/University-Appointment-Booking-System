
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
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
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  ChangeRoleDto,
  ChangeStatusDto,
  CreateUserDto,
  UpdateUserDto,
} from './dto/user.dto';
import { PermissionNames } from '../permissions/permission-catalog';
import {
  PermissionsGuard,
  RequirePermission,
} from '../permissions/permissions.guard';
import { RoleNames } from './role.entity';
import { UsersService } from './users.service';

@ApiTags('User Management')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.ADMIN)
@RequirePermission(PermissionNames.MANAGE_USERS)
export class UsersController {
  constructor(private readonly users: UsersService) { }

  @Get('roles')
  @ApiOperation({ summary: 'List available roles' })
  @ApiResponse({ status: 200, description: 'Roles retrieved successfully.' })
  roles() {
    return this.users.listRoles();
  }

  @Get('users')
  @ApiOperation({ summary: 'Get all users' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully.' })
  findAll() {
    return this.users.findAll();
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiResponse({ status: 200, description: 'User retrieved successfully.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.users.findOne(id);
  }

  @Post('users')
  @ApiOperation({ summary: 'Create a user' })
  @ApiResponse({ status: 201, description: 'User created successfully.' })
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Put('users/:id')
  @ApiOperation({ summary: 'Update user information' })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiResponse({ status: 200, description: 'User updated successfully.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }

  @Put('users/:id/role')
  @ApiOperation({ summary: 'Change user role' })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiResponse({ status: 200, description: 'User role changed successfully.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  changeRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeRoleDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.users.changeRole(id, dto.roleId, admin.id);
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: 'Change user active status' })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiResponse({ status: 200, description: 'User status changed successfully.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  changeStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeStatusDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.users.changeStatus(id, dto.isActive, admin.id);
  }

  @Delete('users/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a user' })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiResponse({ status: 204, description: 'User deleted successfully.' })
  @ApiResponse({ status: 404, description: 'User not found.' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.users.remove(id, admin.id);
  }
}

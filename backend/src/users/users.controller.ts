import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe,
  Patch, Post, Put, UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ChangeRoleDto, ChangeStatusDto, CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { PermissionNames } from '../permissions/permission-catalog';
import { PermissionsGuard, RequirePermission } from '../permissions/permissions.guard';
import { RoleNames } from './role.entity';
import { UsersService } from './users.service';

@Controller('admin')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.ADMIN)
@RequirePermission(PermissionNames.MANAGE_USERS)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('roles')
  roles() {
    return this.users.listRoles();
  }

  @Get('users')
  findAll() {
    return this.users.findAll();
  }

  @Get('users/:id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.users.findOne(id);
  }

  @Post('users')
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Put('users/:id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }

  @Put('users/:id/role')
  changeRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeRoleDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.users.changeRole(id, dto.roleId, admin.id);
  }

  @Patch('users/:id/status')
  changeStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeStatusDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.users.changeStatus(id, dto.isActive, admin.id);
  }

  @Delete('users/:id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() admin: AuthenticatedUser) {
    return this.users.remove(id, admin.id);
  }
}

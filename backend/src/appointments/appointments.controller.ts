import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PermissionNames } from '../permissions/permission-catalog';
import { PermissionsGuard, RequirePermission } from '../permissions/permissions.guard';
import { RoleNames } from '../users/role.entity';
import { BookAppointmentDto } from './appointment.dto';
import { AppointmentsService } from './appointments.service';

@Controller('appointments')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
export class AppointmentsController {
  constructor(private appointments: AppointmentsService) {}

  @Post()
  @RequirePermission(PermissionNames.BOOK)
  @Roles(RoleNames.STUDENT)
  async book(@CurrentUser() user: AuthenticatedUser, @Body() dto: BookAppointmentDto) {
    const appointment = await this.appointments.book(user, dto);
    return { message: 'Appointment request sent', appointment };
  }

  @Get('my')
  @Roles(RoleNames.STUDENT)
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.appointments.mine(user.id);
  }

  @Get('requests')
  @Roles(RoleNames.STAFF)
  requests(@CurrentUser() user: AuthenticatedUser) {
    return this.appointments.requests(user.id);
  }

  @Get('scheduled')
  @Roles(RoleNames.STAFF)
  scheduled(@CurrentUser() user: AuthenticatedUser) {
    return this.appointments.scheduled(user.id);
  }

  @Patch(':id/accept')
  @RequirePermission(PermissionNames.DECIDE)
  @Roles(RoleNames.STAFF)
  accept(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.appointments.accept(user, id);
  }

  @Patch(':id/reject')
  @RequirePermission(PermissionNames.DECIDE)
  @Roles(RoleNames.STAFF)
  reject(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.appointments.reject(user, id);
  }

  @Patch(':id/cancel')
  @RequirePermission(PermissionNames.CANCEL)
  @Roles(RoleNames.STUDENT, RoleNames.STAFF)
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.appointments.cancel(user, id);
  }
}

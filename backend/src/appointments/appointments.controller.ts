import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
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
import { PermissionNames } from '../permissions/permission-catalog';
import { PermissionsGuard, RequirePermission } from '../permissions/permissions.guard';
import { RoleNames } from '../users/role.entity';
import { BookAppointmentDto } from './appointment.dto';
import { AppointmentsService } from './appointments.service';

@ApiTags('Appointments')
@ApiBearerAuth()
@Controller('appointments')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
export class AppointmentsController {
  constructor(private appointments: AppointmentsService) {}

  @Post()
  @RequirePermission(PermissionNames.BOOK)
  @Roles(RoleNames.STUDENT)
  @ApiOperation({ summary: 'Book an appointment' })
  @ApiResponse({ status: 201, description: 'Appointment request sent successfully' })
  @ApiResponse({ status: 400, description: 'Invalid appointment data or unavailable slot' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  async book(@CurrentUser() user: AuthenticatedUser, @Body() dto: BookAppointmentDto) {
    const appointment = await this.appointments.book(user, dto);
    return { message: 'Appointment request sent', appointment };
  }

  @Get('my')
  @Roles(RoleNames.STUDENT)
  @ApiOperation({ summary: 'Get the current student appointments' })
  @ApiResponse({ status: 200, description: 'Student appointments retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.appointments.mine(user.id);
  }

  @Get('requests')
  @Roles(RoleNames.STAFF)
  @ApiOperation({ summary: 'Get appointment requests assigned to the current staff member' })
  @ApiResponse({ status: 200, description: 'Appointment requests retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  requests(@CurrentUser() user: AuthenticatedUser) {
    return this.appointments.requests(user.id);
  }

  @Get('scheduled')
  @Roles(RoleNames.STAFF)
  @ApiOperation({ summary: 'Get scheduled appointments for the current staff member' })
  @ApiResponse({ status: 200, description: 'Scheduled appointments retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  scheduled(@CurrentUser() user: AuthenticatedUser) {
    return this.appointments.scheduled(user.id);
  }

  @Patch(':id/accept')
  @RequirePermission(PermissionNames.DECIDE)
  @Roles(RoleNames.STAFF)
  @ApiOperation({ summary: 'Accept an appointment request' })
  @ApiParam({ name: 'id', description: 'Appointment ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Appointment accepted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  accept(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.appointments.accept(user, id);
  }

  @Patch(':id/reject')
  @RequirePermission(PermissionNames.DECIDE)
  @Roles(RoleNames.STAFF)
  @ApiOperation({ summary: 'Reject an appointment request' })
  @ApiParam({ name: 'id', description: 'Appointment ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Appointment rejected successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  reject(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.appointments.reject(user, id);
  }

  @Patch(':id/cancel')
  @RequirePermission(PermissionNames.CANCEL)
  @Roles(RoleNames.STUDENT, RoleNames.STAFF)
  @ApiOperation({ summary: 'Cancel an appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Appointment cancelled successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.appointments.cancel(user, id);
  }
}
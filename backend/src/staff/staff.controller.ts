import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PermissionNames } from '../permissions/permission-catalog';
import { PermissionsGuard, RequirePermission } from '../permissions/permissions.guard';
import { RoleNames } from '../users/role.entity';
import { ScheduleService } from './schedule.service';
import { CreateProfileDto, PeriodDto, ProfileDto, WorkingHourDto } from './staff.dto';
import { StaffService } from './staff.service';

@ApiTags('Staff')
@ApiBearerAuth()
@Controller('staff')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.STAFF)
export class StaffController {
  constructor(private staff: StaffService, private schedules: ScheduleService) { }

  @Get('my-schedule')
  @ApiOperation({ summary: 'Get the current staff member schedule' })
  @ApiResponse({ status: 200, description: 'Schedule retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  schedule(@CurrentUser() user: AuthenticatedUser) {
    return this.schedules.schedule(user.id);
  }

  @Post('working-hours')
  @RequirePermission(PermissionNames.MANAGE_AVAILABILITY)
  @ApiOperation({ summary: 'Add working hours' })
  @ApiResponse({ status: 201, description: 'Working hours added successfully' })
  @ApiResponse({ status: 400, description: 'Invalid working hours data' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  addHours(@CurrentUser() user: AuthenticatedUser, @Body() dto: WorkingHourDto) {
    return this.schedules.saveHours(user.id, dto);
  }

  @Put('working-hours/:id')
  @RequirePermission(PermissionNames.MANAGE_AVAILABILITY)
  @ApiOperation({ summary: 'Update working hours' })
  @ApiParam({ name: 'id', description: 'Working hours ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Working hours updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid working hours data' })
  @ApiResponse({ status: 404, description: 'Working hours not found' })
  editHours(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: WorkingHourDto,
  ) {
    return this.schedules.saveHours(user.id, dto, id);
  }

  @Delete('working-hours/:id')
  @RequirePermission(PermissionNames.MANAGE_AVAILABILITY)
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete working hours' })
  @ApiParam({ name: 'id', description: 'Working hours ID', example: 1 })
  @ApiResponse({ status: 204, description: 'Working hours deleted successfully' })
  @ApiResponse({ status: 404, description: 'Working hours not found' })
  deleteHours(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.schedules.removeHours(user.id, id);
  }

  @Post('unavailable-periods')
  @RequirePermission(PermissionNames.MANAGE_AVAILABILITY)
  @ApiOperation({ summary: 'Add an unavailable period' })
  @ApiResponse({ status: 201, description: 'Unavailable period added successfully' })
  @ApiResponse({ status: 400, description: 'Invalid unavailable period data' })
  addPeriod(@CurrentUser() user: AuthenticatedUser, @Body() dto: PeriodDto) {
    return this.schedules.savePeriod(user.id, dto);
  }

  @Put('unavailable-periods/:id')
  @RequirePermission(PermissionNames.MANAGE_AVAILABILITY)
  @ApiOperation({ summary: 'Update an unavailable period' })
  @ApiParam({ name: 'id', description: 'Unavailable period ID', example: 1 })
  @ApiResponse({ status: 200, description: 'Unavailable period updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid unavailable period data' })
  @ApiResponse({ status: 404, description: 'Unavailable period not found' })
  editPeriod(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PeriodDto,
  ) {
    return this.schedules.savePeriod(user.id, dto, id);
  }

  @Delete('unavailable-periods/:id')
  @RequirePermission(PermissionNames.MANAGE_AVAILABILITY)
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an unavailable period' })
  @ApiParam({ name: 'id', description: 'Unavailable period ID', example: 1 })
  @ApiResponse({ status: 204, description: 'Unavailable period deleted successfully' })
  @ApiResponse({ status: 404, description: 'Unavailable period not found' })
  deletePeriod(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.schedules.removePeriod(user.id, id);
  }

  @Get()
  @Roles(RoleNames.STUDENT, RoleNames.ADMIN)
  @RequirePermission(PermissionNames.BROWSE_STAFF, PermissionNames.MANAGE_STAFF)
  @ApiOperation({ summary: 'Get the list of academic staff' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Search academic staff by keyword',
    example: 'Computer Science',
  })
  @ApiResponse({ status: 200, description: 'Staff list retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid search parameter' })
  list(@Query('search') search?: string) {
    if (search !== undefined && typeof search !== 'string') throw new BadRequestException('Invalid search');
    return this.staff.list(search);
  }

  @Get(':id/availability')
  @Roles(RoleNames.STUDENT)
  @RequirePermission(PermissionNames.BROWSE_STAFF)
  @ApiOperation({ summary: 'Get staff availability for a specific date' })
  @ApiParam({ name: 'id', description: 'Staff user ID', example: 5 })
  @ApiQuery({
    name: 'date',
    required: false,
    description: 'Date to check availability',
    example: '2026-12-28',
  })
  @ApiResponse({ status: 200, description: 'Staff availability retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid date parameter' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  availability(@Param('id', ParseIntPipe) id: number, @Query('date') date?: string) {
    if (date !== undefined && typeof date !== 'string') throw new BadRequestException('Invalid date');
    return this.schedules.availability(id, date);
  }

  @Get(':id')
  @Roles(RoleNames.STUDENT, RoleNames.ADMIN)
  @RequirePermission(PermissionNames.BROWSE_STAFF, PermissionNames.MANAGE_STAFF)
  @ApiOperation({ summary: 'Get academic staff details' })
  @ApiParam({ name: 'id', description: 'Staff user ID', example: 5 })
  @ApiResponse({ status: 200, description: 'Staff details retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  get(@Param('id', ParseIntPipe) id: number) {
    return this.staff.get(id);
  }
}

@ApiTags('Admin - Staff Management')
@ApiBearerAuth()
@Controller('admin/staff')
@UseGuards(AuthGuard('jwt'), RolesGuard, PermissionsGuard)
@Roles(RoleNames.ADMIN)
@RequirePermission(PermissionNames.MANAGE_STAFF)
export class AdminStaffController {
  constructor(private staff: StaffService) { }

  @Post()
  @ApiOperation({ summary: 'Create an academic staff profile' })
  @ApiResponse({ status: 201, description: 'Staff profile created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid staff profile data' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  create(@Body() dto: CreateProfileDto) {
    return this.staff.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an academic staff profile' })
  @ApiParam({ name: 'id', description: 'Staff profile ID', example: 5 })
  @ApiResponse({ status: 200, description: 'Staff profile updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid staff profile data' })
  @ApiResponse({ status: 404, description: 'Staff profile not found' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: ProfileDto) {
    return this.staff.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an academic staff profile' })
  @ApiParam({ name: 'id', description: 'Staff profile ID', example: 5 })
  @ApiResponse({ status: 204, description: 'Staff profile deleted successfully' })
  @ApiResponse({ status: 404, description: 'Staff profile not found' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.staff.remove(id);
  }
}
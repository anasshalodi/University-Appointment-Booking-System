import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Param,
  ParseIntPipe, Post, Put, Query, UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RoleNames } from '../users/role.entity';
import { ScheduleService } from './schedule.service';
import { CreateProfileDto, PeriodDto, ProfileDto, WorkingHourDto } from './staff.dto';
import { StaffService } from './staff.service';

@Controller('staff')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(RoleNames.STAFF)
export class StaffController {
  constructor(private staff: StaffService, private schedules: ScheduleService) {}

  @Get('my-schedule')
  schedule(@CurrentUser() user: AuthenticatedUser) {
    return this.schedules.schedule(user.id);
  }

  @Post('working-hours')
  addHours(@CurrentUser() user: AuthenticatedUser, @Body() dto: WorkingHourDto) {
    return this.schedules.saveHours(user.id, dto);
  }

  @Put('working-hours/:id')
  editHours(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number,
            @Body() dto: WorkingHourDto) {
    return this.schedules.saveHours(user.id, dto, id);
  }

  @Delete('working-hours/:id')
  @HttpCode(204)
  deleteHours(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.schedules.removeHours(user.id, id);
  }

  @Post('unavailable-periods')
  addPeriod(@CurrentUser() user: AuthenticatedUser, @Body() dto: PeriodDto) {
    return this.schedules.savePeriod(user.id, dto);
  }

  @Put('unavailable-periods/:id')
  editPeriod(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number,
             @Body() dto: PeriodDto) {
    return this.schedules.savePeriod(user.id, dto, id);
  }

  @Delete('unavailable-periods/:id')
  @HttpCode(204)
  deletePeriod(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.schedules.removePeriod(user.id, id);
  }

  @Get()
  @Roles(RoleNames.STUDENT, RoleNames.ADMIN)
  list(@Query('search') search?: string) {
    if (search !== undefined && typeof search !== 'string') throw new BadRequestException('Invalid search');
    return this.staff.list(search);
  }

  @Get(':id/availability')
  @Roles(RoleNames.STUDENT)
  availability(@Param('id', ParseIntPipe) id: number, @Query('date') date?: string) {
    if (date !== undefined && typeof date !== 'string') throw new BadRequestException('Invalid date');
    return this.schedules.availability(id, date);
  }

  @Get(':id')
  @Roles(RoleNames.STUDENT, RoleNames.ADMIN)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.staff.get(id);
  }
}

@Controller('admin/staff')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(RoleNames.ADMIN)
export class AdminStaffController {
  constructor(private staff: StaffService) {}

  @Post()
  create(@Body() dto: CreateProfileDto) {
    return this.staff.create(dto);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: ProfileDto) {
    return this.staff.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.staff.remove(id);
  }
}

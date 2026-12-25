import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class ProfileDto {
  @ApiProperty({
    description: 'Academic department of the staff member',
    example: 'Computer Science',
    maxLength: 120,
  })
  @Matches(/\S/)
  @MaxLength(120)
  department: string;

  @ApiProperty({
    description: 'Office location of the staff member',
    example: 'Building A, Room 205',
    maxLength: 120,
  })
  @Matches(/\S/)
  @MaxLength(120)
  office_location: string;
}

export class CreateProfileDto extends ProfileDto {
  @ApiProperty({
    description: 'ID of the user assigned as academic staff',
    example: 5,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  staff_id: number;
}

const time = /^([01]\d|2[0-3]):[0-5]\d$/;

export class WorkingHourDto {
  @ApiProperty({
    description: 'Day of the week',
    example: 'Monday',
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  })
  @IsIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  day_of_week: string;

  @ApiProperty({
    description: 'Start time in 24-hour format',
    example: '09:00',
  })
  @Matches(time)
  start_time: string;

  @ApiProperty({
    description: 'End time in 24-hour format',
    example: '15:00',
  })
  @Matches(time)
  end_time: string;
}

export class PeriodDto {
  @ApiProperty({
    description: 'Start date and time of the unavailable period',
    example: '2026-12-28T10:00:00',
    format: 'date-time',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  start_datetime: string;

  @ApiProperty({
    description: 'End date and time of the unavailable period',
    example: '2026-12-28T12:00:00',
    format: 'date-time',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  end_datetime: string;

  @ApiPropertyOptional({
    description: 'Reason for the unavailable period',
    example: 'Department meeting',
    maxLength: 180,
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(180)
  reason?: string;
}
import { IsDateString, IsIn, IsInt, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';

export class ProfileDto {
  @Matches(/\S/)
  @MaxLength(120)
  department: string;

  @Matches(/\S/)
  @MaxLength(120)
  office_location: string;
}

export class CreateProfileDto extends ProfileDto {
  @IsInt()
  @Min(1)
  staff_id: number;
}

const time = /^([01]\d|2[0-3]):[0-5]\d$/;

export class WorkingHourDto {
  @IsIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  day_of_week: string;

  @Matches(time)
  start_time: string;

  @Matches(time)
  end_time: string;
}

export class PeriodDto {
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  start_datetime: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  end_datetime: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(180)
  reason?: string;
}

import { IsDateString, IsInt, Matches, Min } from 'class-validator';

export class BookAppointmentDto {
  @IsInt()
  @Min(1)
  staff_id: number;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  start_datetime: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  end_datetime: string;
}

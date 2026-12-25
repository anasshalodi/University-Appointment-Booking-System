import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, Matches, Min } from 'class-validator';

export class BookAppointmentDto {
  @ApiProperty({
    description: 'ID of the academic staff member',
    example: 5,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  staff_id: number;

  @ApiProperty({
    description: 'Appointment start date and time',
    example: '2026-12-28T10:00:00',
    format: 'date-time',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  start_datetime: string;

  @ApiProperty({
    description: 'Appointment end date and time',
    example: '2026-12-28T10:30:00',
    format: 'date-time',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  end_datetime: string;
}
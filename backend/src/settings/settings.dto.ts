import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, Max, Min } from 'class-validator';

export class SettingsDto {
  @ApiProperty({
    description: 'Duration of each appointment slot in minutes',
    example: 30,
    enum: [15, 20, 30, 45, 60],
  })
  @IsIn([15, 20, 30, 45, 60])
  slot_minutes: number;

  @ApiProperty({
    description: 'Maximum number of days in advance that an appointment can be booked',
    example: 30,
    minimum: 1,
    maximum: 60,
  })
  @IsInt()
  @Min(1)
  @Max(60)
  booking_window_days: number;
}
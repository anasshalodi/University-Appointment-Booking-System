import { IsIn, IsInt, Max, Min } from 'class-validator';

export class SettingsDto {
  @IsIn([15, 20, 30, 45, 60])
  slot_minutes: number;

  @IsInt()
  @Min(1)
  @Max(60)
  booking_window_days: number;
}

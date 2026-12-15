import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsInt, IsString, Length, MaxLength, Min, ValidateIf } from 'class-validator';
import { RegisterDto } from '../../auth/dto/register.dto';

export class CreateUserDto extends RegisterDto {
  @IsInt()
  @Min(1)
  roleId: number;
}

export class UpdateUserDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 160)
  fullName?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

export class ChangeRoleDto {
  @IsInt()
  @Min(1)
  roleId: number;
}

export class ChangeStatusDto {
  @IsBoolean()
  isActive: boolean;
}

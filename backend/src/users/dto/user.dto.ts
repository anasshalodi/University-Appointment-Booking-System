
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsString,
  Length,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { RegisterDto } from '../../auth/dto/register.dto';

export class CreateUserDto extends RegisterDto {
  @ApiProperty({
    description: 'The ID of the role assigned to the user',
    example: 2,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  roleId: number;
}

export class UpdateUserDto {
  @ApiPropertyOptional({
    description: 'The updated full name of the user',
    example: 'Lina Haddad',
    minLength: 2,
    maxLength: 160,
  })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 160)
  fullName?: string;

  @ApiPropertyOptional({
    description: 'The updated email address of the user',
    example: 'lina@uni.edu',
    maxLength: 254,
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

export class ChangeRoleDto {
  @ApiProperty({
    description: 'The ID of the new role',
    example: 2,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  roleId: number;
}

export class ChangeStatusDto {
  @ApiProperty({
    description: 'Whether the user account is active',
    example: true,
  })
  @IsBoolean()
  isActive: boolean;
}

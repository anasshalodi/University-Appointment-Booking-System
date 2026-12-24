
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'The user email address',
    example: 'lina@uni.edu',
    maxLength: 254,
  })
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({
    description: 'The user password',
    example: 'Passw0rd!',
    minLength: 1,
    maxLength: 72,
  })
  @IsString()
  @Length(1, 72)
  password: string;
}

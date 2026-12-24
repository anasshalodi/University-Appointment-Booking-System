
import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsInt, Min } from 'class-validator';

export class SetPermissionsDto {
  @ApiProperty({
    description: 'List of permission IDs to assign to the role',
    example: [1, 2, 3],
    type: [Number],
    maxItems: 100,
  })
  @IsArray()
  @ArrayMaxSize(100)
  @IsInt({ each: true })
  @Min(1, { each: true })
  permissionIds: number[];
}

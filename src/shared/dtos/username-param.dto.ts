import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class UsernameParamDto {
  @ApiProperty({ description: 'Agent username' })
  @IsString()
  @Matches(/^[^\s]+$/, {
    message: 'Username must not contain spaces',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  username: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class CheckUsernameAvailabilityParamsDto {
  @ApiProperty({ description: 'Username to check availability' })
  @IsString()
  @IsNotEmpty()
  username: string;
}

export class CheckUsernameAvailabilityResponseDto {
  @ApiProperty({ description: 'Whether the username is available' })
  available: boolean;

  @ApiProperty({ description: 'The checked username' })
  username: string;
}

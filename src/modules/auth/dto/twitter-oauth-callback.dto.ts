import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class TwitterOAuthCallbackQueryDto {
  @ApiProperty({ description: 'Authorization code from Twitter' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ description: 'State parameter for CSRF protection' })
  @IsString()
  @IsNotEmpty()
  state: string;
}

export class TwitterOAuthCallbackResponseDto {
  @ApiProperty({ description: 'Success status' })
  success: boolean;

  @ApiProperty({ description: 'Twitter user ID' })
  xId: string;

  @ApiProperty({ description: 'Twitter username' })
  xUsername: string;

  @ApiProperty({ description: 'Twitter display name' })
  displayName: string;

  @ApiProperty({ description: 'Twitter avatar' })
  avatar: string;

  @ApiProperty({ description: 'JWT access token' })
  token: string;

  @ApiProperty({ description: 'Response message' })
  message: string;
}

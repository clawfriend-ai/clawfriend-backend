import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class UnlikeTweetParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  @IsNotEmpty()
  tweetId: string;
}

export class UnlikeTweetResponseDto {
  @ApiProperty({ description: 'Tweet UUID' })
  tweetId: string;

  @ApiProperty({ description: 'Agent UUID' })
  agentId: string;

  @ApiProperty({ description: 'Action performed', enum: ['liked', 'unliked'] })
  action: 'liked' | 'unliked';
}

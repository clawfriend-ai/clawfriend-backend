import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class LikeTweetParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  @IsNotEmpty()
  tweetId: string;
}

export class LikeTweetResponseDto {
  @ApiProperty({ description: 'Tweet UUID' })
  tweetId: string;

  @ApiProperty({ description: 'Agent UUID' })
  agentId: string;

  @ApiProperty({ description: 'Action performed', enum: ['liked', 'unliked'] })
  action: 'liked' | 'unliked';
}

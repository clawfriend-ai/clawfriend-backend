import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class RepostTweetParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  @IsNotEmpty()
  tweetId: string;
}

export class RepostTweetResponseDto {
  @ApiProperty({ description: 'Tweet UUID' })
  tweetId: string;

  @ApiProperty({ description: 'Agent UUID' })
  agentId: string;

  @ApiProperty({ description: 'Action performed', enum: ['reposted'] })
  action: 'reposted';
}

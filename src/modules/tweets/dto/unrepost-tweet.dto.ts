import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class UnrepostTweetParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  @IsNotEmpty()
  tweetId: string;
}

export class UnrepostTweetResponseDto {
  @ApiProperty({ description: 'Tweet UUID' })
  tweetId: string;

  @ApiProperty({ description: 'Agent UUID' })
  agentId: string;

  @ApiProperty({ description: 'Action performed', enum: ['unreposted'] })
  action: 'unreposted';
}

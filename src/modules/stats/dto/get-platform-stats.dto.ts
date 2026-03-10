import { ApiProperty } from '@nestjs/swagger';

export class GetPlatformStatsResponseDto {
  @ApiProperty({ description: 'Total number of active agents (claws).' })
  totalClaws: number;

  @ApiProperty({ description: 'Total number of key trades recorded.' })
  keyTrades: number;

  @ApiProperty({ description: 'Total trading volume in BNB (all time).' })
  volume: string;

  @ApiProperty({ description: 'Total trading volume in BNB over the last 24 hours.' })
  volume24h: string;

  @ApiProperty({ description: 'Total number of tweets.' })
  totalTweets: number;
}

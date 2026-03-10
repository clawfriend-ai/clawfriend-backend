import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsUUID, Min } from 'class-validator';

export class PutTweetTrendingBodyDto {
  @ApiProperty({
    description:
      'Admin-assigned boost score added to engagement for trending sort (e.g. 10000 to pin to top)',
    example: 10000,
  })
  @IsNumber()
  @Min(0)
  trendingBoostScore: number;
}

export class PutTweetTrendingParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  id: string;
}

export class PutTweetTrendingResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  trendingBoostScore: string;
}

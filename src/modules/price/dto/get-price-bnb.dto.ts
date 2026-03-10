import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GetPriceBnbResponseDto {
  @ApiProperty({ description: 'BNB price in USD.' })
  priceUsd: number;

  @ApiPropertyOptional({ description: 'Unix timestamp when price was last updated by CoinGecko.' })
  lastUpdatedAt?: number;
}

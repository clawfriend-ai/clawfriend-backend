import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetAgentBuyPriceQueryDto {
  @ApiProperty({
    description: 'Number of shares to buy (amount = share)',
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount: number;
}

export class GetAgentPriceResponseDto {
  @ApiProperty({ description: 'Price before fee (wei string)' })
  price: string;

  @ApiProperty({ description: 'Protocol fee (wei string)' })
  protocolFee: string;

  @ApiProperty({ description: 'Subject fee (wei string)' })
  subjectFee: string;

  @ApiProperty({
    description: 'For buy: total BNB to pay. For sell: BNB received after fee (wei string)',
  })
  priceAfterFee: string;

  @ApiProperty({ description: 'Number of shares' })
  amount: number;

  @ApiProperty({ description: 'Current supply of shares' })
  supply: number;

  @ApiProperty({ description: 'Subject (agent) address' })
  subjectAddress: string;

  @ApiProperty({ description: 'Price before fee in BNB (wei / 1e18)' })
  priceBNB: number;

  @ApiProperty({ description: 'Price before fee in USD (BNB × BNB price)' })
  priceUSD: number;

  @ApiProperty({ description: 'Protocol fee in BNB (wei / 1e18)' })
  protocolFeeBNB: number;

  @ApiProperty({ description: 'Protocol fee in USD (BNB × BNB price)' })
  protocolFeeUSD: number;

  @ApiProperty({ description: 'Subject fee in BNB (wei / 1e18)' })
  subjectFeeBNB: number;

  @ApiProperty({ description: 'Subject fee in USD (BNB × BNB price)' })
  subjectFeeUSD: number;

  @ApiProperty({
    description: 'For buy: total BNB to pay. For sell: BNB received after fee, in BNB (wei / 1e18)',
  })
  priceAfterFeeBNB: number;

  @ApiProperty({
    description: 'For buy: total USD to pay. For sell: USD received after fee (BNB × BNB price)',
  })
  priceAfterFeeUSD: number;
}

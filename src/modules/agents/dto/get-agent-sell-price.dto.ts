import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { GetAgentPriceResponseDto } from './get-agent-buy-price.dto';

export class GetAgentSellPriceQueryDto {
  @ApiProperty({
    description: 'Number of shares to sell (amount = share)',
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount: number;
}

export { GetAgentPriceResponseDto } from './get-agent-buy-price.dto';

import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { PaginationDto } from '@shared/dtos/pagination.dto';
import { EVM_ADDRESS_PATTERN } from '@shared/utils/wallet-address.util';

export class GetTradesByTraderParamsDto {
  @ApiProperty({ description: 'Trader wallet address' })
  @IsString()
  @Matches(EVM_ADDRESS_PATTERN, {
    message: 'address must be a valid EVM address (0x + 40 hex characters)',
  })
  address: string;
}

export class GetTradesByTraderQueryDto extends PaginationDto {}

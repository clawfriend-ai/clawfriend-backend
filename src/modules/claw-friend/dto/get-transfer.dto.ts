import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min, Matches } from 'class-validator';
import { Type } from 'class-transformer';
import { GetQuoteTransactionDto } from './get-quote.dto';

export class GetTransferQueryDto {
  @ApiProperty({ description: 'Address of the shares subject (agent)' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'shares_subject must be a valid EVM address',
  })
  shares_subject: string;

  @ApiProperty({ description: 'Recipient address' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'to_address must be a valid EVM address',
  })
  to_address: string;

  @ApiProperty({ description: 'Number of shares to transfer', minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({
    description:
      'Sender wallet address; when provided, response includes transaction to sign and send',
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'wallet_address must be a valid EVM address',
  })
  wallet_address?: string;
}

export class GetTransferResponseDto {
  @ApiPropertyOptional({
    description: 'Transaction to sign and send when wallet_address was provided',
  })
  transaction?: GetQuoteTransactionDto;
}

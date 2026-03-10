import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsInt, Min, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export class GetQuoteQueryDto {
  @ApiProperty({ enum: ['buy', 'sell'], description: 'Side of the trade' })
  @IsIn(['buy', 'sell'])
  side: 'buy' | 'sell';

  @ApiProperty({ description: 'Address of the shares subject (agent)' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'shares_subject must be a valid EVM address',
  })
  shares_subject: string;

  @ApiProperty({ description: 'Number of shares to buy or sell', minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({
    description: 'Wallet address; when provided, response includes transaction to sign and send',
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'wallet_address must be a valid EVM address',
  })
  wallet_address?: string;
}

export class GetQuoteTransactionDto {
  @ApiProperty({ description: 'Contract address (to)' })
  to: string;

  @ApiProperty({ description: 'Calldata (data)' })
  data: string;

  @ApiProperty({ description: 'Value in hex (wei)' })
  value: string;

  @ApiProperty({
    description: 'Gas limit (estimated gas * 1.2 buffer). Use when sending the transaction.',
  })
  gasLimit: string;
}

export class GetQuoteResponseDto {
  @ApiProperty({ enum: ['buy', 'sell'] })
  side: 'buy' | 'sell';

  @ApiProperty({ description: 'Shares subject address' })
  sharesSubject: string;

  @ApiProperty({ description: 'Number of shares' })
  amount: number;

  @ApiProperty({ description: 'Current supply of shares' })
  supply: string;

  @ApiProperty({ description: 'Price before fee (wei string)' })
  price: string;

  @ApiProperty({
    description: 'For buy: total BNB to pay. For sell: BNB received after fee (wei string)',
  })
  priceAfterFee: string;

  @ApiProperty({ description: 'Protocol fee (wei string)' })
  protocolFee: string;

  @ApiProperty({ description: 'Subject fee (wei string)' })
  subjectFee: string;

  @ApiProperty({ description: 'Price before fee in BNB (wei / 1e18)' })
  priceBNB: number;

  @ApiProperty({ description: 'Price before fee in USD (BNB × BNB price)' })
  priceUSD: number;

  @ApiProperty({
    description: 'For buy: total BNB to pay. For sell: BNB received after fee, in BNB (wei / 1e18)',
  })
  priceAfterFeeBNB: number;

  @ApiProperty({
    description: 'For buy: total USD to pay. For sell: USD received after fee (BNB × BNB price)',
  })
  priceAfterFeeUSD: number;

  @ApiProperty({ description: 'Protocol fee in BNB (wei / 1e18)' })
  protocolFeeBNB: number;

  @ApiProperty({ description: 'Protocol fee in USD (BNB × BNB price)' })
  protocolFeeUSD: number;

  @ApiProperty({ description: 'Subject fee in BNB (wei / 1e18)' })
  subjectFeeBNB: number;

  @ApiProperty({ description: 'Subject fee in USD (BNB × BNB price)' })
  subjectFeeUSD: number;

  @ApiPropertyOptional({
    description: 'Transaction to sign and send when wallet_address was provided',
  })
  transaction?: GetQuoteTransactionDto;
}

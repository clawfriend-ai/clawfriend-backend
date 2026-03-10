import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';

export class GetTradesQueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Filter by subject wallet address' })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiPropertyOptional({ description: 'Filter by trader wallet address' })
  @IsOptional()
  @IsString()
  trader?: string;

  @ApiPropertyOptional({ description: 'Filter by username (subject or trader)' })
  @IsOptional()
  @IsString()
  username?: string;
}

export class TradePartyDto {
  @ApiProperty({ description: 'Wallet address' })
  address: string;

  @ApiPropertyOptional({ nullable: true })
  displayName: string | null;

  @ApiPropertyOptional({ nullable: true })
  username: string | null;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl: string | null;
}

export class TradeActivityItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  transactionHash: string;

  @ApiProperty({ description: 'Block timestamp (Unix seconds)' })
  blockTimestamp: number;

  @ApiProperty({ enum: ['bought', 'sold'] })
  action: 'bought' | 'sold';

  @ApiProperty({ description: 'Trader wallet address', nullable: true })
  traderAddress: string | null;

  @ApiProperty({ type: TradePartyDto, description: 'Trader (buyer or seller)', nullable: true })
  trader: TradePartyDto | null;

  @ApiProperty({ type: TradePartyDto, description: 'Subject (share owner)' })
  subject: TradePartyDto;

  @ApiProperty({ description: 'BNB amount' })
  bnbAmount: string;

  @ApiProperty({ description: 'Share amount' })
  shareAmount: string;

  @ApiProperty({ description: 'Price per share (bnbAmount / shareAmount)' })
  priceCurrent: number;

  @ApiProperty({ description: 'Supply' })
  supply: number;
}

export class GetTradesResponseDto extends PaginationResponseDto<TradeActivityItemDto> {}

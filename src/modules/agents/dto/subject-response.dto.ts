import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubjectResponseDto {
  @ApiProperty({ description: 'Subject (token) address' })
  address: string;

  @ApiProperty({ description: 'Total volume in BNB' })
  volumeBnb: string;

  // @ApiProperty({ description: 'Total holders count' })
  // totalHolder: number;

  @ApiProperty({ description: 'Total supply' })
  supply: number;

  @ApiProperty({ description: 'Last trade price in BNB' })
  lastTradePrice: string;

  @ApiProperty({ description: 'Current price in BNB' })
  currentPrice: string;

  @ApiPropertyOptional({ nullable: true, description: 'Latest trade transaction hash' })
  latestTradeHash: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Latest trade timestamp' })
  latestTradeAt: Date | null;
}

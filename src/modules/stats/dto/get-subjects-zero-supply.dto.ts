import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';

export class GetSubjectsZeroSupplyBodyDto {
  @ApiPropertyOptional({
    description:
      'If true (default), only return list. If false, update subject supply and currentPrice from last trade then return list.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => (value === false || value === 'false' ? false : true))
  preview?: boolean = true;
}

export class SubjectZeroSupplyItemDto {
  @ApiProperty({ description: 'Subject wallet address' })
  address: string;

  @ApiProperty({
    description: 'Supply (0 when preview; when preview=false may be updated from last trade)',
  })
  supply: number;

  @ApiProperty({ description: 'Volume in BNB' })
  volumeBnb: string;

  @ApiProperty({ description: 'Total holders' })
  totalHolder: number;

  @ApiProperty({ description: 'Last trade price' })
  lastTradePrice: string;

  @ApiProperty({ description: 'Current price' })
  currentPrice: string;

  @ApiProperty({ nullable: true })
  latestTradeHash: string | null;

  @ApiProperty({ nullable: true })
  latestTradeAt: Date | null;
}

export class GetSubjectsZeroSupplyResponseDto {
  @ApiProperty({ type: [SubjectZeroSupplyItemDto], description: 'Subjects with supply = 0' })
  subjects: SubjectZeroSupplyItemDto[];
}

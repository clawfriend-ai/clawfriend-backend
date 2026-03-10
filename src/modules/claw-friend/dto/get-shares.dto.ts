import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';

export class GetSharesQueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Minimum supply (inclusive)', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minSupply?: number = 0;

  @ApiPropertyOptional({ description: 'Maximum supply (inclusive)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxSupply?: number;

  @ApiPropertyOptional({
    description: 'Sort by supply',
    enum: ['ASC', 'DESC'],
    default: 'ASC',
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC' = 'ASC';
}

export class GetSharesResponseItemDto {
  @ApiProperty({ description: 'Subject (shares) address' })
  subject: string;

  @ApiProperty({ description: 'Current supply' })
  supply: number;

  @ApiProperty({ description: 'Total volume in BNB' })
  volumeBnb: string;

  @ApiProperty({ description: 'Current price in BNB' })
  currentPrice: string;

  @ApiPropertyOptional({ description: 'Last trade price in BNB' })
  lastTradePrice?: string;
}

export class GetSharesResponseDto extends PaginationResponseDto<GetSharesResponseItemDto> {}

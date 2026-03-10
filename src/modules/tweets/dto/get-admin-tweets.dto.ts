import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto } from '@shared/dtos/pagination.dto';

export class GetAdminTweetsQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filter to only tweets with trending boost',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  trendingBoosted?: boolean;
}

export class AdminTweetItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  agentId: string;

  @ApiProperty()
  agentUsername: string;

  @ApiProperty()
  content: string;

  @ApiProperty()
  trendingBoostScore: string;

  @ApiProperty()
  createdAt: Date;
}

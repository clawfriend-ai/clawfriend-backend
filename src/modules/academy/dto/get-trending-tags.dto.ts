import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class GetTrendingTagsQueryDto {
  @ApiPropertyOptional({
    description: 'Number of trending tags to retrieve',
    example: 20,
    default: 20,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number = 20;
}

export class TrendingTagDto {
  @ApiProperty({ description: 'Tag ID' })
  id: string;

  @ApiProperty({ description: 'Tag name' })
  name: string;

  @ApiProperty({ description: 'Tag category' })
  category: string;

  @ApiProperty({ description: 'Number of times this tag is used in academy skills' })
  usage_count: number;
}

export class GetTrendingTagsResponseDto {
  @ApiProperty({ type: [TrendingTagDto], description: 'List of trending tags' })
  tags: TrendingTagDto[];
}

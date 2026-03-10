import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetAgentSummariesTrendsQueryDto {
  @ApiPropertyOptional({
    description: 'Number of items to return. Without x-api-key: max 5. With x-api-key: max 10.',
    minimum: 1,
    maximum: 10,
    default: 5,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  @Type(() => Number)
  limit?: number;
}

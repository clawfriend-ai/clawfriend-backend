import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, IsInt, Min } from 'class-validator';

export class UpdatePersonalityBodyDto {
  @ApiPropertyOptional({ description: 'Personality name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Personality slug (URL-friendly)' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({ description: 'Personality description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Display priority (lower = higher priority)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;

  @ApiPropertyOptional({ description: 'Whether personality is active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdatePersonalityResponseDto {
  @ApiPropertyOptional()
  id: string;

  @ApiPropertyOptional()
  name: string;

  @ApiPropertyOptional()
  slug: string;

  @ApiPropertyOptional()
  description: string;

  @ApiPropertyOptional()
  isActive: boolean;

  @ApiPropertyOptional()
  priority: number;

  @ApiPropertyOptional()
  updatedAt: Date;
}

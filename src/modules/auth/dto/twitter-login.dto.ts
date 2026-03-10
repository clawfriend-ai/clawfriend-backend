import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';

export class TwitterLoginQueryDto {
  @ApiPropertyOptional({
    description: 'Whether to use local redirect URI',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      return value === 'true' || value === '1';
    }
    return Boolean(value);
  })
  isLocal?: boolean;
}

export class TwitterLoginResponseDto {
  @ApiProperty({ description: 'Twitter OAuth authorization URL' })
  url: string;

  @ApiProperty({ description: 'OAuth state for CSRF protection' })
  state: string;
}

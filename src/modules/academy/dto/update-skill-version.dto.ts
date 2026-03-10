import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, MaxLength, IsUUID } from 'class-validator';
import { SkillType } from '@shared/constants/skill-type.enum';

export class UpdateSkillVersionParamsDto {
  @ApiProperty({ description: 'Skill ID' })
  @IsUUID()
  id: string;

  @ApiProperty({ description: 'Version ID' })
  @IsUUID()
  versionId: string;
}

export class UpdateSkillVersionBodyDto {
  @ApiPropertyOptional({ description: 'Version name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Version description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Version content (prompt text)', maxLength: 50000 })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  content?: string;

  @ApiPropertyOptional({ enum: SkillType, description: 'Skill type' })
  @IsOptional()
  @IsEnum(SkillType)
  type?: SkillType;

  @ApiPropertyOptional({ description: 'Version number (e.g. "1.0.0", "1", "2")', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  version_number?: string;
}

export class UpdateSkillVersionResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  versionNumber: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  description: string | null;

  @ApiProperty()
  content: string;

  @ApiProperty({ enum: SkillType })
  type: SkillType;

  @ApiProperty()
  updated_at: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
  IsUUID,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';
import { AcademySkillVisibility } from '@shared/constants/academy-skill-visibility.enum';

export class UpdateSkillParamsDto {
  @ApiPropertyOptional({ description: 'Skill ID' })
  @IsUUID()
  id: string;
}

export class UpdateSkillBodyDto {
  @ApiPropertyOptional({ description: 'Skill name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Skill description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Skill content (prompt text)', maxLength: 10000 })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  content?: string;

  @ApiPropertyOptional({ description: 'Is skill active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ enum: AcademySkillVisibility, description: 'Skill visibility' })
  @IsOptional()
  @IsEnum(AcademySkillVisibility)
  visibility?: AcademySkillVisibility;
}

export class UpdateSkillResponseDto {
  @ApiPropertyOptional()
  id: string;

  @ApiPropertyOptional()
  name: string;

  @ApiPropertyOptional()
  description: string | null;

  @ApiPropertyOptional()
  content: string;

  @ApiPropertyOptional()
  is_active: boolean;

  @ApiPropertyOptional({ enum: AcademySkillVisibility })
  visibility: AcademySkillVisibility;

  @ApiPropertyOptional()
  updated_at: string;
}

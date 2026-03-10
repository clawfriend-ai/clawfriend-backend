import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsBoolean, MaxLength, IsEnum } from 'class-validator';
import { SkillCreatorDto } from './get-skills.dto';
import { SkillType } from '@shared/constants/skill-type.enum';
import { AcademySkillVisibility } from '@shared/constants/academy-skill-visibility.enum';

export class CreateSkillBodyDto {
  @ApiProperty({ description: 'Skill name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ description: 'Skill description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Skill content (prompt text)', maxLength: 50000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50000)
  content: string;

  @ApiPropertyOptional({ description: 'Is skill active', default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiProperty({ enum: SkillType, description: 'Skill type', default: SkillType.Skill })
  @IsEnum(SkillType)
  type: SkillType;

  @ApiPropertyOptional({
    enum: AcademySkillVisibility,
    description: 'Skill visibility',
    default: AcademySkillVisibility.PUBLIC,
  })
  @IsOptional()
  @IsEnum(AcademySkillVisibility)
  visibility?: AcademySkillVisibility;

  @ApiPropertyOptional({ description: 'Version number (e.g. "1.0.0", "1", "2")', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  version_number?: string;
}

export class CreateSkillResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  description: string | null;

  @ApiProperty()
  content: string;

  @ApiProperty()
  is_active: boolean;

  @ApiProperty({ enum: SkillType, description: 'Skill type' })
  type: SkillType;

  @ApiProperty({ enum: AcademySkillVisibility, description: 'Skill visibility' })
  visibility: AcademySkillVisibility;

  @ApiProperty({ type: SkillCreatorDto, nullable: true, description: 'Creator information' })
  creator: SkillCreatorDto | null;

  @ApiProperty()
  created_at: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength, IsUUID } from 'class-validator';
import { CreateSkillBodyDto } from './create-skill.dto';
import { SkillType } from '@shared/constants/skill-type.enum';

export class CreateSkillVersionParamsDto {
  @ApiProperty({ description: 'Skill ID' })
  @IsUUID()
  id: string;
}

export class CreateSkillVersionBodyDto extends CreateSkillBodyDto {
  @ApiProperty({ description: 'Version number (e.g. "1.0.0", "1", "2")', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  version_number: string;
}

export class CreateSkillVersionResponseDto {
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
  created_at: string;
}

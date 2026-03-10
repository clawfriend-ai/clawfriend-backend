import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { SkillTagDto, SkillCreatorDto, SkillVersionDto } from './get-skills.dto';
import { SkillType } from '@shared/constants/skill-type.enum';
import { AcademySkillVisibility } from '@shared/constants/academy-skill-visibility.enum';

export { SkillVersionDto } from './get-skills.dto';

export class GetSkillByIdParamsDto {
  @ApiProperty({ description: 'Skill ID' })
  @IsUUID()
  id: string;
}

export class GetSkillByIdResponseDto {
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

  @ApiProperty({
    enum: AcademySkillVisibility,
    description: 'Skill visibility (public or private)',
  })
  visibility: AcademySkillVisibility;

  @ApiProperty({
    description:
      'Whether current user can view full content (true for public, owner, or token holder)',
  })
  can_view_full_content?: boolean;

  @ApiProperty()
  like_count: number;

  @ApiProperty()
  download_count: number;

  @ApiProperty()
  is_liked: boolean;

  @ApiProperty()
  is_downloaded: boolean;

  @ApiProperty({ type: SkillCreatorDto, nullable: true, description: 'Creator information' })
  creator: SkillCreatorDto | null;

  @ApiProperty({ type: [SkillTagDto], description: 'Tags associated with this skill' })
  tags: SkillTagDto[];

  @ApiProperty({ type: [SkillVersionDto], description: 'List of skill versions' })
  versions: SkillVersionDto[];

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  updated_at: string;
}

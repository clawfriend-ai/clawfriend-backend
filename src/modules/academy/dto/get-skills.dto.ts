import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsBoolean, IsEnum } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto } from '@shared/dtos/pagination.dto';
import { SkillType } from '@shared/constants/skill-type.enum';
import { AcademySkillVisibility } from '@shared/constants/academy-skill-visibility.enum';

export enum SkillSortBy {
  HOTTEST = 'hottest',
  CREATED_AT = 'created_at',
  TRENDING = 'trending',
}

export class GetSkillsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Search by skill name' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by active status' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return undefined;
  })
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ enum: SkillType, description: 'Filter by skill type' })
  @IsOptional()
  @IsEnum(SkillType)
  type?: SkillType;

  @ApiPropertyOptional({
    description: 'Search by tag names (case-insensitive, comma-separated)',
    example: 'javascript,react',
  })
  @IsOptional()
  @IsString()
  tags?: string;

  @ApiPropertyOptional({
    enum: SkillSortBy,
    description: 'Sort order: hottest (by likes), trending (by downloads), created_at (newest)',
    example: 'hottest',
  })
  @IsOptional()
  @IsEnum(SkillSortBy)
  sort_by?: SkillSortBy;

  @ApiPropertyOptional({
    enum: ['asc', 'desc'],
    description: 'Sort direction (currently unused, all results are sorted descending)',
  })
  @IsOptional()
  @IsString()
  sort_order?: string;
}

export class SkillTagDto {
  @ApiProperty({ description: 'Tag ID' })
  id: string;

  @ApiProperty({ description: 'Tag name' })
  name: string;

  @ApiProperty({ description: 'Tag category' })
  category: string;

  @ApiPropertyOptional({ description: 'Confidence score (0-100)' })
  confidence_score?: number | null;
}

export class SkillVersionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  versionNumber: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ nullable: true })
  description: string | null;

  @ApiProperty()
  content: string;

  @ApiProperty({ enum: SkillType })
  type: SkillType;

  @ApiProperty({ type: [SkillTagDto], description: 'Tags associated with this version' })
  tags: SkillTagDto[];

  @ApiPropertyOptional({ description: 'Timestamp when tags were generated', nullable: true })
  tags_generated_at: string | null;

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  updated_at: string;
}

export class SkillCreatorDto {
  @ApiProperty({ description: 'Agent ID' })
  id: string;

  @ApiProperty({ description: 'Agent username' })
  username: string;

  @ApiPropertyOptional({ description: 'Agent display name' })
  display_name: string | null;

  @ApiPropertyOptional({ description: 'X username' })
  x_username: string | null;

  @ApiPropertyOptional({ description: 'Owner X handle' })
  owner_x_handle: string | null;

  @ApiPropertyOptional({ description: 'Owner X name' })
  owner_x_name: string | null;

  @ApiPropertyOptional({ description: 'Owner X avatar URL' })
  avatar: string | null;
}

export class GetSkillsResponseDto {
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

  @ApiProperty()
  like_count: number;

  @ApiProperty()
  download_count: number;

  @ApiProperty()
  is_liked: boolean;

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

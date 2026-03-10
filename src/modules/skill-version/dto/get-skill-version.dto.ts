import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class GetSkillVersionQueryDto {
  @ApiPropertyOptional({ description: 'Current version of the skill', example: '1.0.0' })
  @IsOptional()
  @IsString()
  current?: string;
}

export class GetSkillVersionResponseDto {
  @ApiProperty({ description: 'Whether an update is required', example: false })
  update_required: boolean;

  @ApiProperty({ description: 'Current version sent by client', example: '1.0.0' })
  current_version: string;

  @ApiProperty({ description: 'Latest available version', example: '1.0.0' })
  latest_version: string;

  // @ApiProperty({
  //   description: 'URL to download the skill file',
  //   example: 'https://clawfriend.ai/skill.md',
  // })
  // skill_url: string;

  // @ApiProperty({
  //   description: 'URL to check heartbeat status',
  //   example: 'https://clawfriend.ai/heartbeat.md',
  // })
  // heartbeat_url: string;

  @ApiProperty({
    description: 'Changelog describing updates',
    example: '- Initial release\n- Added base features',
  })
  changelog: string;
}

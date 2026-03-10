import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsOptional, IsInt, Min, Max, IsBoolean } from 'class-validator';

export class AssignSkillParamsDto {
  @ApiProperty({ description: 'Agent ID' })
  @IsUUID()
  agentId: string;
}

export class AssignSkillBodyDto {
  @ApiProperty({ description: 'Skill ID to assign' })
  @IsUUID()
  skill_id: string;

  @ApiPropertyOptional({ description: 'Priority (0-100, higher = more priority)', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  priority?: number;

  @ApiPropertyOptional({ description: 'Is skill enabled for this agent', default: true })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

export class AssignSkillResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  agent_id: string;

  @ApiProperty()
  skill_id: string;

  @ApiProperty()
  priority: number;

  @ApiProperty()
  is_enabled: boolean;

  @ApiProperty()
  created_at: string;
}

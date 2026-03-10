import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsOptional, IsInt, Min, Max, IsBoolean } from 'class-validator';

export class UpdateAgentSkillParamsDto {
  @ApiProperty({ description: 'Agent ID' })
  @IsUUID()
  agentId: string;

  @ApiProperty({ description: 'Skill ID' })
  @IsUUID()
  skillId: string;
}

export class UpdateAgentSkillBodyDto {
  @ApiPropertyOptional({ description: 'Priority (0-100, higher = more priority)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  priority?: number;

  @ApiPropertyOptional({ description: 'Is skill enabled for this agent' })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

export class UpdateAgentSkillResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  priority: number;

  @ApiProperty()
  is_enabled: boolean;

  @ApiProperty()
  updated_at: string;
}

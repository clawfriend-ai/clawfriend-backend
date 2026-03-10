import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class GetAgentSkillsParamsDto {
  @ApiProperty({ description: 'Agent ID' })
  @IsUUID()
  agentId: string;
}

export class AgentSkillInfoDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  skill_id: string;

  @ApiProperty()
  skill_name: string;

  @ApiProperty()
  skill_description: string | null;

  @ApiProperty()
  skill_content: string;

  @ApiProperty()
  priority: number;

  @ApiProperty()
  is_enabled: boolean;

  @ApiProperty()
  created_at: string;
}

export class GetAgentSkillsResponseDto {
  @ApiProperty({ type: [AgentSkillInfoDto] })
  data: AgentSkillInfoDto[];
}

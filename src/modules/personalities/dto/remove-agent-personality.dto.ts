import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class RemoveAgentPersonalityParamsDto {
  @ApiProperty({ description: 'Agent UUID' })
  @IsUUID()
  agentId: string;

  @ApiProperty({ description: 'Personality UUID' })
  @IsUUID()
  personalityId: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsArray, IsOptional, IsInt, Min, ArrayMinSize } from 'class-validator';

export class AssignAgentPersonalitiesBodyDto {
  @ApiProperty({ description: 'Array of personality IDs to assign', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  personalityIds: string[];

  @ApiPropertyOptional({
    description:
      'Array of priorities (1 = primary, 2 = secondary, etc.). Must match personalityIds length if provided',
    type: [Number],
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(1, { each: true })
  priorities?: number[];
}

export class AgentPersonalityInfoDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  personalityId: string;

  @ApiProperty()
  personalityName: string;

  @ApiProperty()
  personalitySlug: string;

  @ApiProperty()
  personalityDescription: string;

  @ApiProperty()
  priority: number;

  @ApiProperty()
  isEnabled: boolean;

  @ApiProperty()
  createdAt: Date;
}

export class AssignAgentPersonalitiesResponseDto {
  @ApiProperty({ type: [AgentPersonalityInfoDto] })
  agentPersonalities: AgentPersonalityInfoDto[];
}

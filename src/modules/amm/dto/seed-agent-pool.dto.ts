import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsString, IsNotEmpty, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class AgentPoolItemDto {
  @ApiProperty({ description: 'Agent UUID' })
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty({ description: 'Private key for the agent' })
  @IsString()
  @IsNotEmpty()
  privateKey: string;
}

export class SeedAgentPoolBodyDto {
  @ApiProperty({ type: [AgentPoolItemDto], description: 'List of agents with id and privateKey' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AgentPoolItemDto)
  agents: AgentPoolItemDto[];
}

export class SeedAgentPoolResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  imported: number;

  @ApiProperty()
  skipped: number;

  @ApiProperty()
  errors: string[];
}

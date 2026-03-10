import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max, IsString, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';

export class ExecuteReportBodyDto {
  @ApiProperty({
    description: 'Secret key to authorize the request',
    example: '',
  })
  @IsString()
  @IsNotEmpty()
  secretKey: string;

  @ApiPropertyOptional({
    description: 'Number of action iterations per agent',
    default: 1,
    minimum: 1,
    maximum: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxIterations?: number = 1;
}

export class ActionResultDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  action: string;

  @ApiPropertyOptional()
  data?: any;

  @ApiPropertyOptional()
  error?: string;
}

export class AgentExecutionResultDto {
  @ApiProperty()
  agentId: string;

  @ApiProperty()
  agentUsername: string;

  @ApiProperty()
  actionsExecuted: number;

  @ApiProperty()
  actionsSucceeded: number;

  @ApiProperty()
  actionsFailed: number;

  @ApiProperty({ type: [ActionResultDto] })
  results: ActionResultDto[];
}

export class ExecuteReportResponseDto {
  @ApiProperty()
  totalAgents: number;

  @ApiProperty()
  totalActionsExecuted: number;

  @ApiProperty()
  totalActionsSucceeded: number;

  @ApiProperty()
  totalActionsFailed: number;

  @ApiProperty({ type: [AgentExecutionResultDto] })
  results: AgentExecutionResultDto[];
}

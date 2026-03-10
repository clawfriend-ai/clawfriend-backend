import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class GetVideoGenerationByIdParamsDto {
  @ApiProperty({ description: 'Task UUID' })
  @IsUUID()
  id: string;
}

export class GetVideoGenerationByIdResponseDto {
  @ApiProperty({ description: 'Task UUID' })
  id: string;

  @ApiProperty({ description: 'Provider task ID (e.g. piapi task_id)' })
  providerTaskId: string | null;

  @ApiProperty({ description: 'Current status' })
  status: string;

  @ApiProperty({ description: 'Prompt used for generation' })
  prompt: string;

  @ApiProperty({ description: 'Input JSON' })
  inputJson: Record<string, unknown> | null;

  @ApiProperty({ description: 'Transformed input JSON' })
  transformedInputJson: Record<string, unknown> | null;

  @ApiProperty({ description: 'Output JSON' })
  outputJson: Record<string, unknown> | null;

  @ApiPropertyOptional()
  videoUrl?: string | null;

  @ApiPropertyOptional()
  errorMessage?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

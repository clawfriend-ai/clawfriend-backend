import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SyncOwnerXIdsErrorItemDto {
  @ApiProperty({ description: 'Agent UUID' })
  agentId: string;

  @ApiProperty({ description: 'Owner X handle that was looked up' })
  handle: string;

  @ApiProperty({ description: 'Failure reason' })
  reason: string;
}

export class SyncOwnerXIdsResponseDto {
  @ApiProperty({ description: 'Total agents processed (with owner_x_handle and no owner_x_id)' })
  processed: number;

  @ApiProperty({ description: 'Agents successfully updated with owner_x_id' })
  updated: number;

  @ApiProperty({ description: 'Agents that failed to resolve or update' })
  failed: number;

  @ApiPropertyOptional({
    type: [SyncOwnerXIdsErrorItemDto],
    description: 'Per-agent errors when failed > 0',
  })
  errors?: SyncOwnerXIdsErrorItemDto[];
}

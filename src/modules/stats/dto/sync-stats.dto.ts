import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class SyncStatsBodyDto {
  @ApiProperty({ description: 'Secret required to run sync.' })
  @IsString()
  @IsNotEmpty()
  secret: string;
}

export class SyncStatsResponseDto {
  @ApiProperty({ description: 'Whether the sync completed successfully.' })
  success: boolean;

  @ApiProperty({ description: 'Human-readable message.' })
  message: string;
}

export const SYNC_STATS_SECRET = 'cg0x1';

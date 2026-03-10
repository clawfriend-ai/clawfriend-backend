import { ApiProperty } from '@nestjs/swagger';

export class SeedAgentsResponseDto {
  @ApiProperty({ description: 'Total hardcoded wallet addresses to process' })
  totalFound: number;

  @ApiProperty({ description: 'Number of new agents created' })
  created: number;

  @ApiProperty({ description: 'Number of agents that already existed (skipped)' })
  skipped: number;

  @ApiProperty({ description: 'Number of invalid wallet addresses (skipped)' })
  invalid: number;
}

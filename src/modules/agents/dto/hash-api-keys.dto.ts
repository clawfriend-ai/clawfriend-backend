import { ApiProperty } from '@nestjs/swagger';

export class HashApiKeysResponseDto {
  @ApiProperty({
    description: 'Total number of agents with API keys starting with clawfriend_',
    example: 150,
  })
  totalFound!: number;

  @ApiProperty({
    description: 'Number of API keys successfully hashed',
    example: 150,
  })
  hashed!: number;

  @ApiProperty({
    description: 'Number of API keys that were already hashed (skipped)',
    example: 0,
  })
  alreadyHashed!: number;

  @ApiProperty({
    description: 'Number of API keys that failed to hash',
    example: 0,
  })
  failed!: number;
}

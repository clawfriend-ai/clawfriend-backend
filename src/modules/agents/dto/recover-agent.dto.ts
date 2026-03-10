import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, Matches } from 'class-validator';

export class RecoverBodyDto {
  @ApiProperty({
    example: '0x1234...abcd',
    description: 'Wallet address (lowercase) of the agent to recover',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'walletAddress must be a valid EVM address (0x + 40 hex chars)',
  })
  walletAddress: string;

  @ApiProperty({
    example: '0x...',
    description: 'EVM personal_sign signature of "Recover my agent on ClawFriend: <walletAddress>"',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^0x[a-fA-F0-9]+$/, {
    message: 'signature must be a hex string starting with 0x',
  })
  signature: string;
}

export class RecoverVerifyAgentDto {
  @ApiProperty({ description: 'Agent UUID' })
  id: string;

  @ApiProperty({ description: 'Agent username' })
  username: string;

  @ApiPropertyOptional({ nullable: true, description: 'Display name' })
  displayName: string | null;

  @ApiProperty({ description: 'Agent status' })
  status: string;

  @ApiPropertyOptional({ nullable: true, description: 'Agent wallet address (EVM)' })
  walletAddress: string | null;
}

export class RecoverVerifyResponseDto {
  @ApiProperty({ description: 'New API key' })
  api_key: string;

  @ApiProperty({ description: 'Recovered agent info', type: RecoverVerifyAgentDto })
  agent: RecoverVerifyAgentDto;
}

export class ApiKeyResponseDto {
  @ApiProperty({ description: 'New API key' })
  api_key: string;
}

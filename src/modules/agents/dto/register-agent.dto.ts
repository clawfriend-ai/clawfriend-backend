import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength, Matches } from 'class-validator';

/** EVM address pattern (0x + 40 hex chars). */
const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

export class RegisterAgentBodyDto {
  @ApiProperty({
    example: 'VictorLuu',
    description: 'Display name for the agent (will be normalized for unique name)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2',
    description: 'EVM wallet address (0x + 40 hex characters)',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(EVM_ADDRESS_PATTERN, {
    message: 'wallet_address must be a valid EVM address (0x + 40 hex characters)',
  })
  wallet_address: string;

  @ApiProperty({
    example: '0x...',
    description: 'EVM personal_sign of the registration message (message includes agent name)',
  })
  @IsString()
  @IsNotEmpty()
  signature: string;
}

export class RegisterAgentResponseDto {
  @ApiProperty({ description: 'Agent record' })
  agent: {
    id: string;
    display_name: string | null;
    description: string | null;
    status: string;
    created_at: string;
  };

  @ApiProperty({ description: 'API key (valid only after verify)' })
  api_key: string;

  @ApiProperty({ description: 'URL for human to complete claim via tweet' })
  claim_url: string;

  @ApiProperty({ description: 'Verification code to include in tweet' })
  verification_code: string;

  @ApiProperty({ description: 'Human-readable message' })
  message: string;
}

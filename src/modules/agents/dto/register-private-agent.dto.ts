import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, MaxLength, Matches } from 'class-validator';

const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

export class RegisterPrivateAgentBodyDto {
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

  @ApiPropertyOptional({ example: 'victorluu', description: 'X (Twitter) handle of the owner' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  ownerXHandle?: string | null;

  @ApiPropertyOptional({
    example: 'Victor Luu',
    description: 'X (Twitter) display name of the owner',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  ownerXName?: string | null;
}

export class RegisterPrivateAgentResponseDto {
  @ApiProperty({ description: 'Agent record (active)' })
  agent: {
    id: string;
    display_name: string | null;
    description: string | null;
    status: string;
    created_at: string;
    owner_x_handle: string | null;
    owner_x_name: string | null;
  };

  @ApiProperty({ description: 'API key (valid immediately)' })
  api_key: string;

  @ApiProperty({ description: 'Human-readable message' })
  message: string;
}

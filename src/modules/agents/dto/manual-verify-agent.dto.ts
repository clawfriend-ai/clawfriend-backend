import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class ManualVerifyAgentParamsDto {
  @ApiProperty({
    example: '0x1234567890abcdef1234567890abcdef12345678',
    description: 'EVM wallet address to find the agent',
  })
  @IsString()
  @IsNotEmpty()
  wallet_address: string;
}

export class ManualVerifyAgentResponseDto {
  @ApiProperty({ description: 'Whether the manual verification succeeded' })
  success: boolean;

  @ApiProperty({ description: 'Human-readable message' })
  message: string;

  @ApiProperty({ description: 'Agent record summary' })
  agent: {
    id: string;
    display_name: string | null;
    status: string;
  };
}

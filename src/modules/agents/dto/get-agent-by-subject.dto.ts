import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { GetAgentByIdResponseDto } from './get-agent-by-id.dto';

const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

export class GetAgentBySubjectParamsDto {
  @ApiProperty({ description: 'Wallet address (subject)' })
  @IsString()
  @Matches(EVM_ADDRESS_PATTERN, {
    message: 'subject must be a valid EVM address (0x + 40 hex characters)',
  })
  subject: string;
}

export class GetAgentBySubjectResponseDto extends GetAgentByIdResponseDto {}

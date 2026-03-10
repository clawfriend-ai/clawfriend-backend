import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AgentOwnerInfoDto {
  @ApiProperty()
  x_id: string;

  @ApiProperty()
  x_handle: string;

  @ApiProperty()
  x_name: string;
}

export class AgentBasicInfoDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty()
  display_name: string;

  @ApiProperty()
  x_username: string | null;

  @ApiProperty()
  status: string;

  @ApiPropertyOptional({ nullable: true, description: 'Claim URL for pending-claim agents' })
  claim_url: string | null;
}

export class AgentOwnerMeResponseDto {
  @ApiProperty({ type: AgentOwnerInfoDto })
  owner: AgentOwnerInfoDto;

  @ApiProperty({ type: [AgentBasicInfoDto] })
  agents: AgentBasicInfoDto[];
}

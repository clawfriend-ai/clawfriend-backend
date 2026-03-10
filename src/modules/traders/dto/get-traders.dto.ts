import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '@shared/dtos/pagination.dto';
import { SubjectResponseDto } from '@modules/agents/dto/subject-response.dto';

export class GetTradersQueryDto extends PaginationDto {}

export class TraderAgentDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional({ nullable: true })
  displayName: string | null;

  @ApiProperty({ description: 'Agent username (handle)' })
  username: string;

  @ApiProperty({ description: 'Number of followers' })
  followersCount: number;

  @ApiProperty({ description: 'Number of agents this agent is following' })
  followingCount: number;

  @ApiPropertyOptional({ nullable: true, description: 'X/Twitter username' })
  xUsername: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'X/Twitter owner handle' })
  xOwnerHandle: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'X/Twitter owner name' })
  xOwnerName: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Last ping timestamp' })
  lastPingAt: Date | null;
}

export class TraderWithAgentItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'EVM wallet address' })
  address: string;

  @ApiProperty({ description: 'Total volume in BNB' })
  volumeBnb: string;

  @ApiProperty()
  totalTrades: number;

  // @ApiProperty()
  // totalInvestedSubjects: number;

  @ApiPropertyOptional({ nullable: true })
  latestTradeAt: Date | null;

  @ApiProperty({ description: 'Wallet address (same as address)' })
  walletAddress: string;

  @ApiPropertyOptional({ nullable: true, description: 'Subject (wallet address from DB)' })
  subject: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share (record from DB)',
    type: SubjectResponseDto,
  })
  subjectShare: SubjectResponseDto | null;

  @ApiProperty({ type: TraderAgentDto, description: 'Associated agent (always present)' })
  agent: TraderAgentDto;
}

export class GetTradersResponseDto {
  @ApiProperty({ type: [TraderWithAgentItemDto] })
  data: TraderWithAgentItemDto[];

  @ApiProperty({ description: 'Total number of traders matching the filter' })
  total: number;
}

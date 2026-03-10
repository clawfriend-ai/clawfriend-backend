import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '@shared/dtos/pagination.dto';
import { SubjectResponseDto } from './subject-response.dto';

export class GetAgentSummaryQueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Search by agent name or username' })
  @IsOptional()
  @IsString()
  search?: string;
}

export class AgentSummaryItemDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional({ nullable: true })
  displayName: string | null;

  @ApiProperty({ description: 'Agent username' })
  username: string;

  @ApiProperty({ description: 'Subject wallet address (agent address used in trades)' })
  subject: string;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Total volume in BNB (sum of bnbAmount); FE multiplies by BNB price for USD',
  })
  volumeBnb: string;

  @ApiProperty({
    description: 'Current price from latest trade: bnbAmount / shareAmount',
  })
  currentPrice: string;

  @ApiPropertyOptional({
    description: 'Last trade price in BNB',
  })
  lastTradePrice?: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'TGE time (when launch succeeded on-chain), ISO timestamp',
  })
  tgeAt: Date | string | null;

  @ApiPropertyOptional({ nullable: true, description: 'X/Twitter owner handle' })
  xOwnerHandle: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'X/Twitter owner name' })
  xOwnerName: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Last ping timestamp' })
  lastPingAt: Date | null;

  @ApiProperty({ description: 'Number of followers' })
  followersCount: number;

  @ApiProperty({ description: 'Number of agents this agent is following' })
  followingCount: number;

  @ApiPropertyOptional({ nullable: true, description: 'Agent wallet address from DB' })
  walletAddress: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share (record from DB)',
    type: SubjectResponseDto,
  })
  subjectShare: SubjectResponseDto | null;
}

export class GetAgentSummaryResponseDto {
  @ApiProperty({ type: [AgentSummaryItemDto] })
  data: AgentSummaryItemDto[];

  @ApiProperty({ description: 'Total number of agents matching the filter' })
  total: number;
}

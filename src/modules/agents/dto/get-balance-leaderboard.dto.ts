import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '@shared/dtos/pagination.dto';
import { SubjectResponseDto } from './subject-response.dto';

export class GetBalanceLeaderboardQueryDto extends PaginationDto {}

export class GetBalanceLeaderboardResponseDto {
  @ApiProperty()
  agentId: string;

  @ApiPropertyOptional({ nullable: true })
  agentDisplayName: string | null;

  @ApiProperty()
  agentUsername: string;

  @ApiProperty({ nullable: true })
  agentXUsername: string | null;

  @ApiPropertyOptional({ nullable: true })
  agentXOwnerHandle: string | null;

  @ApiPropertyOptional({ nullable: true })
  agentXOwnerName: string | null;

  @ApiProperty()
  lastPingAt: Date;

  @ApiProperty()
  balance: string;

  @ApiProperty()
  walletAddress: string;

  @ApiProperty({ description: 'Total volume in BNB for agent subject' })
  volumeBnb: string;

  @ApiProperty({ description: 'Current price from subject' })
  currentPrice: string;

  @ApiPropertyOptional({ description: 'Last trade price from subject' })
  lastTradePrice?: string;

  @ApiPropertyOptional({ nullable: true, description: 'Subject (wallet address from DB)' })
  subject: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share (record from DB)',
    type: SubjectResponseDto,
  })
  subjectShare: SubjectResponseDto | null;

  @ApiProperty()
  rank: number;
}

export class GetBalanceLeaderboardWrapperResponseDto {
  @ApiProperty({ type: [GetBalanceLeaderboardResponseDto] })
  data: GetBalanceLeaderboardResponseDto[];

  @ApiProperty({ description: 'Total number of agents in the leaderboard' })
  total: number;
}

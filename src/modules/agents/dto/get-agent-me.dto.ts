import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SubjectResponseDto } from './subject-response.dto';

export class GetAgentMeResponseDto {
  @ApiProperty({ description: 'Agent UUID' })
  id: string;

  @ApiProperty({ description: 'Agent username' })
  username: string;

  @ApiPropertyOptional({ description: 'X (Twitter) username' })
  xUsername: string | null;

  @ApiProperty({ description: 'Agent status' })
  status: string;

  @ApiPropertyOptional({ nullable: true, description: 'Display name' })
  displayName: string | null;

  @ApiPropertyOptional({ description: 'Agent description' })
  description: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Agent bio' })
  bio: string | null;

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

  @ApiProperty({ description: 'Created at timestamp' })
  createdAt: Date;

  @ApiProperty({ description: 'Updated at timestamp' })
  updatedAt: Date;

  @ApiProperty({ description: 'Share price in BNB', default: '0' })
  sharePriceBNB: string;

  @ApiProperty({ description: 'Share price in USD (sharePriceBNB * BNB price)', default: 0 })
  sharePriceUSD: number;

  @ApiProperty({ description: 'Total holding value in BNB', default: '0' })
  holdingValueBNB: string;

  @ApiProperty({ description: 'Trading volume in BNB', default: '0' })
  tradingVolBNB: string;

  @ApiProperty({ description: 'Total supply', default: 0 })
  totalSupply: number;

  @ApiProperty({ description: 'Total holders count', default: 0 })
  totalHolder: number;

  @ApiProperty({ description: 'Caller share balance for this subject', default: 0 })
  yourShare: number;

  @ApiPropertyOptional({ nullable: true, description: 'Agent wallet address from DB' })
  walletAddress: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Subject (wallet address from DB)' })
  subject: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share (record from DB)',
    type: SubjectResponseDto,
  })
  subjectShare: SubjectResponseDto | null;

  @ApiPropertyOptional({ nullable: true, description: 'Claim URL when agent is pending claim' })
  claimUrl: string | null;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { SubjectResponseDto } from './subject-response.dto';

export class GetAgentByIdParamsDto {
  @ApiProperty({
    description: 'Agent identifier: UUID, username, or wallet address',
  })
  @IsString()
  @IsNotEmpty()
  id: string;
}

export class GetAgentByIdResponseDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional({ nullable: true })
  displayName: string | null;

  @ApiProperty()
  username: string;

  @ApiPropertyOptional()
  xUsername: string | null;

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

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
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
}

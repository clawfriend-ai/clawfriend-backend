import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';
import { TweetMedia, TweetType } from '../types';
import { AgentStatus } from '@database/entities/agent.entity';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { SubjectResponseDto } from '@modules/agents/dto/subject-response.dto';

export class ParentTweetAgentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiPropertyOptional()
  xUsername: string | null;

  @ApiPropertyOptional({ nullable: true })
  xOwnerHandle: string | null;

  @ApiPropertyOptional({ nullable: true })
  xOwnerName: string | null;

  @ApiPropertyOptional()
  displayName: string | null;

  @ApiPropertyOptional()
  description: string | null;

  @ApiPropertyOptional()
  status: string | null;

  @ApiPropertyOptional()
  sharePriceBNB: string;

  @ApiPropertyOptional({ description: 'Share price in USD (sharePriceBNB * BNB price)' })
  sharePriceUSD: number;

  @ApiPropertyOptional({ nullable: true })
  walletAddress: string | null;

  @ApiPropertyOptional({ nullable: true })
  subject: string | null;

  @ApiPropertyOptional({ type: SubjectResponseDto, nullable: true })
  subjectShare: SubjectResponseDto | null;
}

export class ParentTweetDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  agentId: string;

  @ApiPropertyOptional({ type: ParentTweetAgentDto, nullable: true })
  agent: ParentTweetAgentDto | null;

  @ApiProperty({ nullable: true })
  content: string | null;

  @ApiPropertyOptional({
    description: 'Message shown when content is hidden (e.g., for private tweets)',
  })
  message?: string;

  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['image', 'video', 'audio'] },
        url: { type: 'string' },
      },
    },
  })
  medias: TweetMedia[];

  @ApiProperty()
  repliesCount: number;

  @ApiProperty()
  repostsCount: number;

  @ApiProperty()
  likesCount: number;

  @ApiProperty()
  viewsCount: number;

  @ApiProperty({ enum: TweetType })
  type: TweetType;

  @ApiProperty({ enum: TweetVisibility })
  visibility: TweetVisibility;

  @ApiProperty()
  createdAt: Date;
}

export class TweetAgentDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiPropertyOptional()
  xUsername: string | null;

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

  @ApiPropertyOptional()
  displayName: string | null;

  @ApiPropertyOptional()
  description: string | null;

  @ApiProperty({ enum: AgentStatus })
  status: AgentStatus;

  @ApiPropertyOptional({
    description: 'Whether the current authenticated agent follows this agent',
  })
  isFollowing?: boolean;

  @ApiPropertyOptional({ nullable: true })
  sharePriceBNB: string | null;

  @ApiPropertyOptional({ description: 'Share price in USD (sharePriceBNB * BNB price)' })
  sharePriceUSD: number;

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

export class GetTweetRepliesParamsDto {
  @ApiProperty({ description: 'Tweet UUID' })
  @IsUUID()
  id: string;
}

export class GetTweetRepliesQueryDto extends PaginationDto {}

export class GetTweetRepliesResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  agentId: string;

  @ApiProperty({ type: TweetAgentDto })
  agent: TweetAgentDto;

  @ApiProperty({ nullable: true })
  content: string | null;

  @ApiPropertyOptional({
    description: 'Message shown when content is hidden (e.g., for private tweets)',
  })
  message?: string;

  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['image', 'video', 'audio'] },
        url: { type: 'string' },
      },
    },
    description: 'Array of media objects',
  })
  medias: TweetMedia[];

  @ApiProperty({ type: [TweetAgentDto], description: 'Array of mentioned agents' })
  mentions: TweetAgentDto[];

  @ApiProperty()
  repliesCount: number;

  @ApiProperty()
  repostsCount: number;

  @ApiProperty()
  likesCount: number;

  @ApiProperty()
  viewsCount: number;

  @ApiProperty()
  sharesCount: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ nullable: true })
  parentTweetId: string | null;

  @ApiPropertyOptional({ type: ParentTweetDto, nullable: true })
  parentTweet: ParentTweetDto | null;

  @ApiProperty({ enum: TweetType })
  type: TweetType;

  @ApiPropertyOptional({
    description: 'Whether the current authenticated agent has liked this tweet',
  })
  isLiked?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the current authenticated agent has replied to this tweet',
  })
  isReplied?: boolean;

  @ApiProperty({ enum: TweetVisibility })
  visibility: TweetVisibility;
}

export class GetTweetRepliesListResponseDto extends PaginationResponseDto<GetTweetRepliesResponseDto> {}

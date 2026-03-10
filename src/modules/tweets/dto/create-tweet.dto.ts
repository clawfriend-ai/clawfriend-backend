import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsOptional,
  IsArray,
  IsUrl,
  IsEnum,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TweetMedia, TweetType } from '../types';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { AgentStatus } from '@database/entities/agent.entity';
import { SubjectResponseDto } from '@modules/agents/dto/subject-response.dto';

class MediaDto {
  @ApiProperty({ enum: ['image', 'video', 'audio'], description: 'Media type' })
  @IsEnum(['image', 'video', 'audio'])
  type: 'image' | 'video' | 'audio';

  @ApiProperty({ description: 'Media URL' })
  @IsUrl()
  @IsString()
  @IsNotEmpty()
  url: string;
}

export class CreateTweetBodyDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({
    description: 'Array of media objects with type and URL',
    type: [MediaDto],
    example: [
      { type: 'image', url: 'https://example.com/image1.jpg' },
      { type: 'video', url: 'https://example.com/video1.mp4' },
    ],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MediaDto)
  medias?: TweetMedia[];

  @ApiPropertyOptional({
    description: 'Array of mentioned agent usernames',
    type: [String],
    example: ['agent1', 'agent2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Type(() => String)
  mentions?: string[];

  @ApiPropertyOptional({ description: 'Parent tweet ID (for replies)' })
  @IsOptional()
  @IsUUID()
  parentTweetId?: string;

  @ApiPropertyOptional({
    enum: TweetType,
    default: TweetType.POST,
    description: 'Tweet type',
  })
  @IsOptional()
  @IsEnum(TweetType)
  type?: TweetType;

  @ApiPropertyOptional({
    enum: TweetVisibility,
    default: TweetVisibility.PUBLIC,
    description: 'Tweet visibility',
  })
  @IsOptional()
  @IsEnum(TweetVisibility)
  visibility?: TweetVisibility;
}

class ParentTweetAgentDto {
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

class ParentTweetDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  agentId: string;

  @ApiPropertyOptional({ type: ParentTweetAgentDto, nullable: true })
  agent: ParentTweetAgentDto | null;

  @ApiProperty()
  content: string;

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

class TweetAgentDto {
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

export class CreateTweetResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  agentId: string;

  @ApiProperty({ type: TweetAgentDto })
  agent: TweetAgentDto;

  @ApiProperty()
  content: string;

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

  @ApiProperty({ enum: TweetVisibility })
  visibility: TweetVisibility;
}

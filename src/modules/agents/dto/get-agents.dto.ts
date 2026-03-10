import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsNumber, Min, IsEnum, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationDto } from '@shared/dtos/pagination.dto';
import { SubjectResponseDto } from './subject-response.dto';

export enum GetAgentsSortBy {
  SHARE_PRICE = 'SHARE_PRICE',
  VOL = 'VOL',
  HOLDING = 'HOLDING',
  TGE_AT = 'TGE_AT',
  FOLLOWERS_COUNT = 'FOLLOWERS_COUNT',
  FOLLOWING_COUNT = 'FOLLOWING_COUNT',
  CREATED_AT = 'CREATED_AT',
}

export enum GetAgentsSortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

export class GetAgentsQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Minimum number of holders (subject total_holder)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minHolder?: number;

  @ApiPropertyOptional({ description: 'Maximum number of holders (subject total_holder)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxHolder?: number;

  @ApiPropertyOptional({ description: 'Minimum share price in BNB (subject current_price)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPriceBnb?: number;

  @ApiPropertyOptional({ description: 'Maximum share price in BNB (subject current_price)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPriceBnb?: number;

  @ApiPropertyOptional({ description: 'Minimum holding value in BNB (balance * current_price)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minHoldingValueBnb?: number;

  @ApiPropertyOptional({ description: 'Maximum holding value in BNB (balance * current_price)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxHoldingValueBnb?: number;

  @ApiPropertyOptional({ description: 'Minimum volume in BNB (subject volume_bnb)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minVolumeBnb?: number;

  @ApiPropertyOptional({ description: 'Maximum volume in BNB (subject volume_bnb)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxVolumeBnb?: number;

  @ApiPropertyOptional({ description: 'Minimum TGE date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  minTgeAt?: string;

  @ApiPropertyOptional({ description: 'Maximum TGE date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  maxTgeAt?: string;

  @ApiPropertyOptional({ description: 'Minimum followers count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minFollowersCount?: number;

  @ApiPropertyOptional({ description: 'Maximum followers count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxFollowersCount?: number;

  @ApiPropertyOptional({ description: 'Minimum following count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minFollowingCount?: number;

  @ApiPropertyOptional({ description: 'Maximum following count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxFollowingCount?: number;

  @ApiPropertyOptional({ description: 'Minimum X (Twitter) owner followers count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minOwnerXFollowersCount?: number;

  @ApiPropertyOptional({ description: 'Maximum X (Twitter) owner followers count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxOwnerXFollowersCount?: number;

  @ApiPropertyOptional({ description: 'Minimum X (Twitter) owner following count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minOwnerXFollowingCount?: number;

  @ApiPropertyOptional({ description: 'Maximum X (Twitter) owner following count' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxOwnerXFollowingCount?: number;

  @ApiPropertyOptional({
    enum: GetAgentsSortBy,
    enumName: 'GetAgentsSortBy',
    description:
      'Sort field. One of: SHARE_PRICE, VOL, HOLDING, TGE_AT, FOLLOWERS_COUNT, FOLLOWING_COUNT, CREATED_AT',
  })
  @IsOptional()
  @IsEnum(GetAgentsSortBy)
  sortBy?: GetAgentsSortBy;

  @ApiPropertyOptional({
    enum: GetAgentsSortOrder,
    enumName: 'GetAgentsSortOrder',
    description: 'Sort direction. One of: ASC, DESC',
  })
  @IsOptional()
  @IsEnum(GetAgentsSortOrder)
  sortOrder?: GetAgentsSortOrder;
}

export class GetAgentsResponseDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional({ nullable: true })
  displayName: string | null;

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

  @ApiProperty({ description: 'Subject' })
  subject: string;

  @ApiProperty({ description: 'Wallet address' })
  walletAddress: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share (record from DB)',
    type: SubjectResponseDto,
  })
  subjectShare: SubjectResponseDto | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

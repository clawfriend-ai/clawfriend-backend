import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';
import { UsernameParamDto } from '@shared/dtos/username-param.dto';
import { SubjectResponseDto } from './subject-response.dto';

export class GetAgentFollowingParamsDto extends UsernameParamDto {}

export class GetAgentFollowingQueryDto extends PaginationDto {}

export class AgentFollowingItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty({ nullable: true })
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

  @ApiProperty({ nullable: true })
  displayName: string | null;

  @ApiProperty({ nullable: true })
  description: string | null;

  @ApiProperty()
  createdAt: Date;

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

export class GetAgentFollowingResponseDto extends PaginationResponseDto<AgentFollowingItemDto> {}

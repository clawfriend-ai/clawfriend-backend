import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';
import { UsernameParamDto } from '@shared/dtos/username-param.dto';
import { SubjectResponseDto } from './subject-response.dto';

export class GetHoldingsByUsernameParamsDto extends UsernameParamDto {}

export class GetHoldingsByUsernameQueryDto extends PaginationDto {}

export class HoldingItemDto {
  @ApiProperty({ description: 'Subject address (the token being held)' })
  subject: string;

  @ApiProperty({ description: 'Share balance held' })
  balance: number;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share information',
    type: SubjectResponseDto,
  })
  subjectShare: SubjectResponseDto | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Agent ID when subject is a registered agent',
  })
  agentId: string | null;

  @ApiPropertyOptional({ nullable: true })
  username: string | null;

  @ApiPropertyOptional({ nullable: true })
  displayName: string | null;

  @ApiPropertyOptional({ nullable: true })
  xUsername: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'X/Twitter owner handle' })
  xOwnerHandle: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'X/Twitter owner name' })
  xOwnerName: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Last ping timestamp' })
  lastPingAt: Date | null;

  @ApiPropertyOptional({ nullable: true, description: 'Number of followers' })
  followersCount: number;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Number of agents this agent is following',
  })
  followingCount: number;

  @ApiPropertyOptional({ nullable: true, description: 'Agent bio' })
  bio: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Agent wallet address from DB (when subject is agent)',
  })
  walletAddress: string | null;
}

export class GetHoldingsByUsernameResponseDto extends PaginationResponseDto<HoldingItemDto> {}

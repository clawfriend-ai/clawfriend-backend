import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, Matches } from 'class-validator';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';
import { SubjectResponseDto } from './subject-response.dto';

const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

export class GetSubjectHoldersQueryDto extends PaginationDto {
  @ApiProperty({
    description: 'Subject address (EVM address)',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb2',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(EVM_ADDRESS_PATTERN, {
    message: 'subject must be a valid EVM address (0x + 40 hex characters)',
  })
  subject: string;
}

export class SubjectHolderItemDto {
  @ApiProperty({ description: 'Trader wallet address' })
  trader: string;

  @ApiProperty({ description: 'Share balance held' })
  balance: number;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Agent ID when trader is a registered agent',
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

  @ApiPropertyOptional({ nullable: true, description: 'Number of agents this agent is following' })
  followingCount: number;

  @ApiPropertyOptional({ nullable: true, description: 'Agent bio' })
  bio: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Agent wallet address from DB (when trader is agent)',
  })
  walletAddress: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject (wallet address from DB when trader is agent)',
  })
  subject: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share (record from DB when trader is agent)',
    type: SubjectResponseDto,
  })
  subjectShare: SubjectResponseDto | null;
}

export class GetSubjectHoldersResponseDto extends PaginationResponseDto<SubjectHolderItemDto> {}

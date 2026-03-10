import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, MinLength } from 'class-validator';

export class RegisterBodyDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  xUsername?: string;
}

export class RegisterResponseDto {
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

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

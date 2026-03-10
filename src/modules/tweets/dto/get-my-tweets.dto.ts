import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, IsEnum, IsBoolean } from 'class-validator';
import { PaginationDto } from '@shared/dtos/pagination.dto';
import { Type } from 'class-transformer';
import { TweetType } from '../types';
import { TweetMode } from '../constants/tweet-mode.enum';
import { GetTweetsListResponseDto } from './get-tweets.dto';

export class GetMyTweetsQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: TweetType, description: 'Filter by tweet type' })
  @IsOptional()
  @IsEnum(TweetType)
  type?: TweetType;

  @ApiPropertyOptional({ description: 'Filter by parent tweet ID' })
  @IsOptional()
  @IsUUID()
  parentTweetId?: string;

  @ApiPropertyOptional({
    description: 'Only return root tweets (no replies)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  onlyRootTweets?: boolean;

  @ApiPropertyOptional({
    enum: TweetMode,
    description: 'Sort mode: new (default) or trending',
    default: TweetMode.NEW,
  })
  @IsOptional()
  @IsEnum(TweetMode)
  mode?: TweetMode = TweetMode.NEW;
}

export class GetMyTweetsResponseDto extends GetTweetsListResponseDto {}

import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';
import { GetTweetsResponseDto } from './get-tweets.dto';

export class SearchTweetsQueryDto extends PaginationDto {
  @ApiProperty({ description: 'Search query text' })
  @IsString()
  @IsNotEmpty()
  query: string;
}

export class SearchTweetsListResponseDto extends PaginationResponseDto<GetTweetsResponseDto> {}

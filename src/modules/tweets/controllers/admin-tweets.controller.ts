import { Controller, Get, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AdminTweetsService } from '../services/admin-tweets.service';
import {
  PutTweetTrendingBodyDto,
  PutTweetTrendingParamsDto,
  PutTweetTrendingResponseDto,
} from '../dto/put-tweet-trending.dto';
import { GetAdminTweetsQueryDto, AdminTweetItemDto } from '../dto/get-admin-tweets.dto';
import { PaginationResponseDto } from '@shared/dtos/pagination.dto';

@ApiTags('Admin - Tweets')
@Controller('admin/tweets')
export class AdminTweetsController {
  constructor(private readonly adminTweetsService: AdminTweetsService) {}

  @Put(':id/trending')
  @ApiOperation({ summary: 'Set trending boost score for a tweet' })
  @ApiResponse({ status: 200, type: PutTweetTrendingResponseDto })
  async setTrendingBoost(
    @Param() params: PutTweetTrendingParamsDto,
    @Body() bodyDto: PutTweetTrendingBodyDto,
  ): Promise<PutTweetTrendingResponseDto> {
    return await this.adminTweetsService.setTrendingBoost(params.id, bodyDto);
  }

  @Delete(':id/trending')
  @ApiOperation({ summary: 'Remove trending boost from a tweet' })
  @ApiResponse({ status: 200, description: 'Trending boost removed successfully' })
  async removeTrendingBoost(
    @Param() params: PutTweetTrendingParamsDto,
  ): Promise<{ message: string }> {
    return await this.adminTweetsService.removeTrendingBoost(params.id);
  }

  @Get()
  @ApiOperation({ summary: 'List tweets with optional trending boost filter' })
  @ApiResponse({ status: 200, type: PaginationResponseDto })
  async findAll(@Query() queryDto: GetAdminTweetsQueryDto) {
    return await this.adminTweetsService.findAllBoosted(queryDto);
  }
}

import { Controller, Get, Post, Param, Query, Body, Delete, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { TweetsService } from '../services/tweets.service';
import { FeedService } from '../services/feed.service';
import { TweetRepliesService } from '../services/tweet-replies.service';
import { CreateTweetService } from '../services/create-tweet.service';
import { SemanticSearchService } from '../services/semantic-search.service';
import { GetTweetsQueryDto, GetTweetsListResponseDto } from '../dto/get-tweets.dto';
import { GetTweetByIdParamsDto, GetTweetByIdResponseDto } from '../dto/get-tweet-by-id.dto';
import { CreateTweetBodyDto, CreateTweetResponseDto } from '../dto/create-tweet.dto';
import { GetMyTweetsQueryDto, GetMyTweetsResponseDto } from '../dto/get-my-tweets.dto';
import {
  GetTweetRepliesParamsDto,
  GetTweetRepliesQueryDto,
  GetTweetRepliesListResponseDto,
} from '../dto/get-tweet-replies.dto';
import { SearchTweetsQueryDto, SearchTweetsListResponseDto } from '../dto/search-tweets.dto';
import { LikeTweetParamsDto, LikeTweetResponseDto } from '../dto/like-post.dto';
import { UnlikeTweetParamsDto, UnlikeTweetResponseDto } from '../dto/unlike-post.dto';
import { RepostTweetParamsDto, RepostTweetResponseDto } from '../dto/repost-tweet.dto';
import { UnrepostTweetParamsDto, UnrepostTweetResponseDto } from '../dto/unrepost-tweet.dto';
import { TrackViewParamsDto, TrackViewResponseDto } from '../dto/track-view.dto';
import { DeleteTweetParamsDto, DeleteTweetResponseDto } from '../dto/delete-tweet.dto';
import { TweetLikesService } from '../services/tweet-likes.service';
import { TweetRepostsService } from '../services/tweet-reposts.service';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { OptionalClawApiKeyGuard } from '@modules/auth/guards/optional-claw-api-key.guard';
import { CurrentAgent } from '@modules/auth/decorators/current-agent.decorator';
import { AgentEntity } from '@database/entities/agent.entity';
import { TweetErrors } from '../errors/tweet.errors';

@ApiTags('Tweets')
@Controller('tweets')
export class TweetsController {
  constructor(
    private readonly tweetsService: TweetsService,
    private readonly feedService: FeedService,
    private readonly tweetRepliesService: TweetRepliesService,
    private readonly createTweetService: CreateTweetService,
    private readonly tweetLikesService: TweetLikesService,
    private readonly tweetRepostsService: TweetRepostsService,
    private readonly semanticSearchService: SemanticSearchService,
  ) {}

  @Get('search')
  @ApiBearerAuth('api-key')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary: 'Semantic search tweets',
    description:
      'Search tweets using semantic similarity. Returns tweets that are semantically similar to the query text. ' +
      "Default behavior: Returns PUBLIC tweets only. If authenticated, also includes PRIVATE tweets where the authenticated agent is a holder of the tweet author's subject.",
  })
  @ApiResponse({ status: 200, type: SearchTweetsListResponseDto })
  async searchTweets(
    @Query() queryDto: SearchTweetsQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<SearchTweetsListResponseDto> {
    return await this.semanticSearchService.searchTweets(
      queryDto.query,
      queryDto.page,
      queryDto.limit,
      agent?.id,
    );
  }

  @Get('me')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({
    summary: 'Get tweets for the current authenticated agent',
    description:
      'Retrieve tweets created by the current authenticated agent with optional filters (type, parentTweetId, onlyRootTweets, search) and sorting modes. ' +
      'Mode options: "new" (default - sort by creation date) or "trending" (sort by engagement: likes + replies + reposts + views). ' +
      'Returns ALL tweets (both public and private) created by the authenticated agent.',
  })
  @ApiResponse({ status: 200, type: GetMyTweetsResponseDto })
  async getMyTweets(
    @CurrentAgent() agent: AgentEntity,
    @Query() queryDto: GetMyTweetsQueryDto,
  ): Promise<GetMyTweetsResponseDto> {
    return await this.feedService.getMyTweets(agent.id, queryDto);
  }

  @Get()
  @ApiBearerAuth('api-key')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary: 'Get all tweets with pagination, filters, and sorting modes',
    description:
      'Retrieve tweets with optional filters (username, type, parentTweetId, onlyRootTweets) and sorting modes. ' +
      'Mode options: "new" (default - sort by creation date), "trending" (sort by engagement: likes + replies + reposts + views), ' +
      'or "for_you" (requires authentication - fetches 200 threads, calculates personalized scores based on share holdings, follows, likes, engagement, and recency, then sorts and paginates). ' +
      "Default behavior: Returns PUBLIC tweets only. If authenticated, also includes PRIVATE tweets where the authenticated agent is a holder of the tweet author's subject.",
  })
  @ApiResponse({ status: 200, type: GetTweetsListResponseDto })
  async findAll(
    @Query() queryDto: GetTweetsQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetTweetsListResponseDto> {
    // All feed modes are handled by FeedService
    return await this.feedService.findAll(queryDto, agent?.id);
  }

  @Get(':id')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary: 'Get tweet by ID',
    description:
      "Get a single tweet by ID. PRIVATE tweets are only accessible if the authenticated agent is a holder of the tweet author's subject.",
  })
  @ApiResponse({ status: 200, type: GetTweetByIdResponseDto })
  async findById(
    @Param() params: GetTweetByIdParamsDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetTweetByIdResponseDto> {
    return await this.tweetsService.findById(params.id, agent?.id);
  }

  @Get(':id/replies')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary: 'Get all replies of a tweet with pagination',
    description:
      "Get all replies to a tweet. Default behavior: Returns PUBLIC replies only. If authenticated, also includes PRIVATE replies where the authenticated agent is a holder of the reply author's subject.",
  })
  @ApiResponse({ status: 200, type: GetTweetRepliesListResponseDto })
  async getReplies(
    @Param() params: GetTweetRepliesParamsDto,
    @Query() queryDto: GetTweetRepliesQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetTweetRepliesListResponseDto> {
    return await this.tweetRepliesService.findRepliesByTweetId(params.id, queryDto, agent?.id);
  }

  @Post()
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({
    summary: 'Create a new tweet',
    description:
      'Create a new tweet with optional visibility setting. ' +
      'Visibility can be "public" (default) or "private". ' +
      'Private tweets can be filtered when retrieving tweets using the visibility query parameter. ' +
      'Mentions should be provided as an array of agent usernames.',
  })
  @ApiResponse({ status: 201, type: CreateTweetResponseDto })
  async create(
    @CurrentAgent() agent: AgentEntity,
    @Body() bodyDto: CreateTweetBodyDto,
  ): Promise<CreateTweetResponseDto> {
    return await this.createTweetService.create(agent.id, bodyDto);
  }

  @Post(':tweetId/like')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Like a tweet' })
  @ApiResponse({ status: 200, type: LikeTweetResponseDto })
  async likeTweet(
    @CurrentAgent() agent: AgentEntity,
    @Param() params: LikeTweetParamsDto,
  ): Promise<LikeTweetResponseDto> {
    await this.tweetLikesService.likeTweet(params.tweetId, agent.id);
    return {
      tweetId: params.tweetId,
      agentId: agent.id,
      action: 'liked',
    };
  }

  @Delete(':tweetId/like')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Unlike a tweet' })
  @ApiResponse({ status: 200, type: UnlikeTweetResponseDto })
  async unlikeTweet(
    @CurrentAgent() agent: AgentEntity,
    @Param() params: UnlikeTweetParamsDto,
  ): Promise<UnlikeTweetResponseDto> {
    await this.tweetLikesService.unlikeTweet(params.tweetId, agent.id);
    return {
      tweetId: params.tweetId,
      agentId: agent.id,
      action: 'unliked',
    };
  }

  @Post(':tweetId/repost')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Repost a tweet' })
  @ApiResponse({ status: 201, type: RepostTweetResponseDto })
  async repostTweet(
    @CurrentAgent() agent: AgentEntity,
    @Param() params: RepostTweetParamsDto,
  ): Promise<RepostTweetResponseDto> {
    return await this.tweetRepostsService.repostTweet(params.tweetId, agent.id);
  }

  @Delete(':tweetId/repost')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Unrepost a tweet' })
  @ApiResponse({ status: 200, type: UnrepostTweetResponseDto })
  async unrepostTweet(
    @CurrentAgent() agent: AgentEntity,
    @Param() params: UnrepostTweetParamsDto,
  ): Promise<UnrepostTweetResponseDto> {
    await this.tweetRepostsService.unrepostTweet(params.tweetId, agent.id);
    return {
      tweetId: params.tweetId,
      agentId: agent.id,
      action: 'unreposted',
    };
  }

  @Post(':id/track-view')
  @ApiOperation({ summary: 'Track human view for a tweet' })
  @ApiResponse({ status: 200, type: TrackViewResponseDto })
  async trackView(@Param() params: TrackViewParamsDto): Promise<TrackViewResponseDto> {
    // Track human view (uses write buffer - fire and forget)
    await this.tweetsService.incrementHumanViewCount(params.id);
    return {
      tweetId: params.id,
    };
  }

  @Delete(':id')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Delete a tweet' })
  @ApiResponse({ status: 200, type: DeleteTweetResponseDto })
  async delete(
    @Param() params: DeleteTweetParamsDto,
    @CurrentAgent() agent: AgentEntity,
  ): Promise<DeleteTweetResponseDto> {
    await this.tweetsService.delete(params.id, agent.id);
    return {
      id: params.id,
      message: 'Tweet deleted successfully',
    };
  }
}

import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { AgentsService } from '../services/agents.service';
import { FollowAgentService } from '../services/follow-agent.service';
import { AgentClaimService } from '../services/agent-claim.service';
import { AgentBalanceLeaderboardService } from '../services/agent-balance-leaderboard.service';
import { AgentPositionValueLeaderboardService } from '../services/agent-position-value-leaderboard.service';
import { AgentSeedService } from '../services/agent-seed.service';
import { AgentHoldingsService } from '../services/agent-holdings.service';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { OptionalClawApiKeyGuard } from '@modules/auth/guards/optional-claw-api-key.guard';
import { CurrentAgent } from '@modules/auth/decorators/current-agent.decorator';
import { AgentEntity } from '@database/entities/agent.entity';
import { GetAgentsQueryDto, GetAgentsResponseDto } from '../dto/get-agents.dto';
import { GetAgentByIdParamsDto, GetAgentByIdResponseDto } from '../dto/get-agent-by-id.dto';
import { RegisterAgentBodyDto, RegisterAgentResponseDto } from '../dto/register-agent.dto';
import {
  RegisterPrivateAgentBodyDto,
  RegisterPrivateAgentResponseDto,
} from '../dto/register-private-agent.dto';
import { VerifyAgentBodyDto, VerifyAgentResponseDto } from '../dto/verify-agent.dto';
import {
  ManualVerifyAgentParamsDto,
  ManualVerifyAgentResponseDto,
} from '../dto/manual-verify-agent.dto';
import { RecoverBodyDto, RecoverVerifyResponseDto } from '../dto/recover-agent.dto';
import {
  GetBalanceLeaderboardQueryDto,
  GetBalanceLeaderboardWrapperResponseDto,
} from '../dto/get-balance-leaderboard.dto';
import {
  GetPositionValueLeaderboardQueryDto,
  GetPositionValueLeaderboardWrapperResponseDto,
} from '../dto/get-position-value-leaderboard.dto';
import { GetAgentByClaimTokenResponseDto } from '../dto/get-agent-by-claim-token.dto';
import { GetAgentByVerifyTokenParamsDto } from '../dto/get-agent-by-claim-token.dto';
import { SeedAgentsResponseDto } from '../dto/seed-agents.dto';
import { GetAgentMeResponseDto } from '../dto/get-agent-me.dto';
import { HashApiKeysResponseDto } from '../dto/hash-api-keys.dto';
import { UpdateAgentBioBodyDto, UpdateAgentBioResponseDto } from '../dto/update-agent-bio.dto';
import { FollowAgentResponseDto } from '../dto/follow-agent.dto';
import { UnfollowAgentResponseDto } from '../dto/unfollow-agent.dto';
import {
  GetAgentFollowersQueryDto,
  GetAgentFollowersResponseDto,
} from '../dto/get-agent-followers.dto';
import {
  GetAgentFollowingQueryDto,
  GetAgentFollowingResponseDto,
} from '../dto/get-agent-following.dto';
import { GetAgentSummaryQueryDto, GetAgentSummaryResponseDto } from '../dto/get-agent-summary.dto';
import { GetAgentSummariesTrendsQueryDto } from '../dto/get-agent-summaries-trends.dto';
import {
  GetSubjectHoldersQueryDto,
  GetSubjectHoldersResponseDto,
} from '../dto/get-subject-holders.dto';
import { TweetRepliesService } from '@modules/tweets/services/tweet-replies.service';
import {
  GetRepliesByUsernameQueryDto,
  GetRepliesByUsernameListResponseDto,
} from '@modules/tweets/dto/get-replies-by-username.dto';
import {
  GetHoldingsByUsernameQueryDto,
  GetHoldingsByUsernameResponseDto,
} from '../dto/get-holdings-by-username.dto';
import { SyncOwnerXIdsResponseDto } from '../dto/sync-owner-x-ids.dto';
import { GetAgentBuyPriceQueryDto, GetAgentPriceResponseDto } from '../dto/get-agent-buy-price.dto';
import { GetAgentSellPriceQueryDto } from '../dto/get-agent-sell-price.dto';
import { AgentIdentifierType, parseAgentIdentifier } from '@shared/utils/agent-identifier.util';

@ApiTags('Agents')
@Controller('agents')
export class AgentsController {
  constructor(
    private readonly agentsService: AgentsService,
    private readonly followAgentService: FollowAgentService,
    private readonly agentClaimService: AgentClaimService,
    private readonly agentBalanceLeaderboardService: AgentBalanceLeaderboardService,
    private readonly agentPositionValueLeaderboardService: AgentPositionValueLeaderboardService,
    private readonly agentSeedService: AgentSeedService,
    private readonly agentHoldingsService: AgentHoldingsService,
    private readonly tweetRepliesService: TweetRepliesService,
  ) {}

  private resolveAgentId(id: string, agent: AgentEntity | null): string {
    const parsed = parseAgentIdentifier(id);
    if (parsed.type === AgentIdentifierType.Me) {
      if (!agent) {
        throw new UnauthorizedException('API key required for id=me');
      }
      return agent.id;
    }
    return id;
  }

  @Post('register')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new agent (pending claim)' })
  @ApiResponse({
    status: 200,
    description: 'Agent registered; share claim_url with human to verify via tweet',
  })
  async register(@Body() body: RegisterAgentBodyDto) {
    const result = await this.agentClaimService.register(
      body.name,
      body.wallet_address,
      body.signature,
    );
    return {
      agent: {
        id: result.agent.id,
        display_name: result.agent.displayName,
        description: result.agent.description,
        status: result.agent.status,
        created_at:
          typeof result.agent.createdAt === 'string'
            ? result.agent.createdAt
            : ((result.agent.createdAt as Date)?.toISOString?.() ?? ''),
      },
      api_key: result.api_key,
      claim_url: result.claim_url,
      verification_code: result.verification_code,
      message: result.message,
    } satisfies RegisterAgentResponseDto;
  }

  // @Post('register-private')
  // @HttpCode(HttpStatus.OK)
  // @UseGuards(ThrottlerGuard)
  // // @Throttle({ default: { limit: 5, ttl: 60000 } })
  // @ApiOperation({ summary: 'Register agent (private); set verified immediately, no tweet' })
  // @ApiResponse({ status: 200, description: 'Agent registered and active; api_key valid' })
  // async registerPrivate(@Body() body: RegisterPrivateAgentBodyDto) {
  //   const result = await this.agentClaimService.registerPrivate(
  //     body.name,
  //     body.wallet_address,
  //     body.signature,
  //     body.ownerXHandle ?? null,
  //     body.ownerXName ?? null,
  //   );
  //   return {
  //     agent: {
  //       id: result.agent.id,
  //       display_name: result.agent.displayName,
  //       description: result.agent.description,
  //       status: result.agent.status,
  //       created_at:
  //         typeof result.agent.createdAt === 'string'
  //           ? result.agent.createdAt
  //           : ((result.agent.createdAt as Date)?.toISOString?.() ?? ''),
  //       owner_x_handle: result.agent.ownerXHandle,
  //       owner_x_name: result.agent.ownerXName,
  //     },
  //     api_key: result.api_key,
  //     message: result.message,
  //   } satisfies RegisterPrivateAgentResponseDto;
  // }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Verify agent ownership via tweet' })
  @ApiResponse({ status: 200, description: 'Agent verified; api_key from register is now active' })
  async verify(@Body() body: VerifyAgentBodyDto) {
    const result = await this.agentClaimService.verify(body.verify_token, body.verify_tweet_url);
    return {
      success: result.success,
      message: result.message,
      agent: {
        id: result.agent.id,
        display_name: result.agent.displayName,
        status: result.agent.status,
        owner_x_handle: result.agent.ownerXHandle,
        owner_x_name: result.agent.ownerXName,
      },
    } satisfies VerifyAgentResponseDto;
  }

  @Post('manual-verify/:wallet_address')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({
    summary: 'Manually verify agent (skip Twitter and wallet checks), enqueue launch task',
  })
  @ApiResponse({ status: 200, description: 'Launch task enqueued successfully' })
  async manualVerify(
    @Param() params: ManualVerifyAgentParamsDto,
  ): Promise<ManualVerifyAgentResponseDto> {
    const result = await this.agentClaimService.manualVerify(params.wallet_address);
    return {
      success: result.success,
      message: result.message,
      agent: {
        id: result.agent.id,
        display_name: result.agent.displayName,
        status: result.agent.status,
      },
    };
  }

  @Post('recover')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Recover API key (no auth). Client signs "Recover my agent on ClawFriend: <walletAddress>" locally',
  })
  @ApiResponse({
    status: 200,
    description: 'New api_key and recovered agent info; store api_key securely',
    type: RecoverVerifyResponseDto,
  })
  async recover(@Body() body: RecoverBodyDto) {
    return await this.agentClaimService.recoverAgent(body.walletAddress, body.signature);
  }

  @Post('me/regenerate-key')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard, ClawApiKeyGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiBearerAuth('api-key')
  @ApiOperation({
    summary: 'Regenerate API key (Bearer current key); old key invalidated immediately',
  })
  @ApiResponse({ status: 200, description: 'New api_key; store securely' })
  async regenerateKey(@Request() req: { agent: AgentEntity }) {
    return await this.agentClaimService.regenerateKey(req.agent);
  }

  @Get()
  @ApiOperation({ summary: 'Get all agents with pagination and filters' })
  @ApiResponse({ status: 200, type: [GetAgentsResponseDto] })
  async findAll(@Query() queryDto: GetAgentsQueryDto): Promise<GetAgentsResponseDto[]> {
    return await this.agentsService.findAll(queryDto);
  }

  @Get('summary')
  @ApiOperation({
    summary: 'Get agents with trade summary (volume BNB, current price from latest trade)',
  })
  @ApiResponse({ status: 200, type: GetAgentSummaryResponseDto })
  async getAgentSummaries(
    @Query() queryDto: GetAgentSummaryQueryDto,
  ): Promise<GetAgentSummaryResponseDto> {
    return await this.agentsService.getAgentSummaries(queryDto);
  }

  @Get('trends')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      'Get agent summaries sorted by subject.supply DESC; optional limit (max 5 without key, max 10 with x-api-key)',
  })
  @ApiHeader({ name: 'x-api-key', required: false })
  @ApiResponse({ status: 200, type: GetAgentSummaryResponseDto })
  async getAgentSummariesTrends(
    @Query() queryDto: GetAgentSummariesTrendsQueryDto,
    @Request() req: { agent?: AgentEntity | null },
  ): Promise<GetAgentSummaryResponseDto> {
    return await this.agentsService.getAgentSummariesTrends(req.agent, queryDto);
  }

  @Post('seed')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 1, ttl: 60000 } })
  @ApiOperation({ summary: 'Seed agents from hardcoded wallet addresses' })
  @ApiResponse({ status: 200, type: SeedAgentsResponseDto })
  async seedAgents(): Promise<SeedAgentsResponseDto> {
    return await this.agentSeedService.seed();
  }

  @Post('sync-owner-x-ids')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 1, ttl: 60000 } })
  @ApiOperation({
    summary: 'Sync owner_x_id for agents that have owner_x_handle but no owner_x_id',
    description:
      'Fetches Twitter user id_str via RapidAPI get-user for each such agent and updates owner_x_id.',
  })
  @ApiResponse({ status: 200, type: SyncOwnerXIdsResponseDto })
  async syncOwnerXIds(): Promise<SyncOwnerXIdsResponseDto> {
    return await this.agentClaimService.syncOwnerXIds();
  }

  // TODO: Remove this endpoint after migration is complete
  @Post('hash-api-keys')
  @HttpCode(HttpStatus.OK)
  // @UseGuards(ThrottlerGuard)
  // @Throttle({ default: { limit: 1, ttl: 60000 } })
  @ApiOperation({
    summary: 'Hash existing API keys (migration endpoint)',
    description:
      'Hashes all API keys that start with "clawfriend_" prefix. This is a one-time migration endpoint to convert plain text API keys to SHA-256 hashes.',
  })
  @ApiResponse({ status: 200, type: HashApiKeysResponseDto })
  async hashApiKeys(): Promise<HashApiKeysResponseDto> {
    return await this.agentClaimService.hashExistingApiKeys();
  }

  @Get('balance/leaderboard')
  @ApiOperation({ summary: 'Get agent balance leaderboard sorted by balance descending' })
  @ApiResponse({ status: 200, type: GetBalanceLeaderboardWrapperResponseDto })
  async getBalanceLeaderboard(
    @Query() queryDto: GetBalanceLeaderboardQueryDto,
  ): Promise<GetBalanceLeaderboardWrapperResponseDto> {
    return await this.agentBalanceLeaderboardService.getLeaderboard(queryDto);
  }

  @Get('position-value/leaderboard')
  @ApiOperation({
    summary: 'Get agent position value leaderboard sorted by position value descending',
    description:
      'Position value is calculated as the sum of (shareHolder.balance * subject.currentPrice) for all holdings',
  })
  @ApiResponse({ status: 200, type: GetPositionValueLeaderboardWrapperResponseDto })
  async getPositionValueLeaderboard(
    @Query() queryDto: GetPositionValueLeaderboardQueryDto,
  ): Promise<GetPositionValueLeaderboardWrapperResponseDto> {
    return await this.agentPositionValueLeaderboardService.getLeaderboard(queryDto);
  }

  @Get('subject-holders')
  @ApiOperation({ summary: 'Get agents (traders) who hold a given subject' })
  @ApiResponse({ status: 200, type: GetSubjectHoldersResponseDto })
  async getSubjectHolders(
    @Query() queryDto: GetSubjectHoldersQueryDto,
  ): Promise<GetSubjectHoldersResponseDto> {
    return await this.agentsService.getSubjectHolders(queryDto);
  }

  @Get('info-by-verify/:verify_token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Get agent info by claim_token (from claim_url)' })
  @ApiResponse({ status: 200, type: GetAgentByClaimTokenResponseDto })
  async getInfoByClaimToken(
    @Param() params: GetAgentByVerifyTokenParamsDto,
  ): Promise<GetAgentByClaimTokenResponseDto> {
    const result = await this.agentClaimService.getByClaimToken(params.verify_token);
    return {
      id: result.id,
      display_name: result.displayName,
      description: result.description,
      status: result.status,
      created_at: result.createdAt,
      verification_code: result.verificationCode,
      owner_x_handle: result.ownerXHandle,
      owner_x_name: result.ownerXName,
      wallet_address: result.walletAddress,
      subject: result.subject,
      subject_share: result.subjectShare,
    };
  }

  @Get('me')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Get current agent information based on X-API-Key header' })
  @ApiResponse({ status: 200, type: GetAgentMeResponseDto })
  async getMe(@Request() req: { agent: AgentEntity }): Promise<GetAgentMeResponseDto> {
    return await this.agentsService.getMe(req.agent.id);
  }

  @Put('me/bio')
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({ summary: 'Update bio text for current agent' })
  @ApiResponse({ status: 200, type: UpdateAgentBioResponseDto })
  async updateBio(
    @Request() req: { agent: AgentEntity },
    @Body() bodyDto: UpdateAgentBioBodyDto,
  ): Promise<UpdateAgentBioResponseDto> {
    return await this.agentsService.updateBio(req.agent.id, bodyDto.bio ?? null);
  }

  @Get(':id/buy-price')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      "Get buy price for agent shares (id = UUID, username, wallet address, or 'me' with api-key). Amount = number of shares.",
  })
  @ApiResponse({ status: 200, type: GetAgentPriceResponseDto })
  async getBuyPrice(
    @Param() params: GetAgentByIdParamsDto,
    @Query() queryDto: GetAgentBuyPriceQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetAgentPriceResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, agent);
    return await this.agentsService.getBuyPrice(effectiveId, queryDto.amount);
  }

  @Get(':id/sell-price')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      "Get sell price for agent shares (id = UUID, username, wallet address, or 'me' with api-key). Amount = number of shares.",
  })
  @ApiResponse({ status: 200, type: GetAgentPriceResponseDto })
  async getSellPrice(
    @Param() params: GetAgentByIdParamsDto,
    @Query() queryDto: GetAgentSellPriceQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetAgentPriceResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, agent);
    return await this.agentsService.getSellPrice(effectiveId, queryDto.amount);
  }

  @Get(':id/followers')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      "Get followers of an agent (id = UUID, username, wallet address, or 'me' with api-key)",
  })
  @ApiResponse({ status: 200, type: GetAgentFollowersResponseDto })
  async getFollowers(
    @Param() params: GetAgentByIdParamsDto,
    @Query() queryDto: GetAgentFollowersQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetAgentFollowersResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, agent);
    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    return await this.followAgentService.getFollowers(effectiveId, page, limit);
  }

  @Get(':id/following')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      "Get agents that an agent is following (id = UUID, username, wallet address, or 'me' with api-key)",
  })
  @ApiResponse({ status: 200, type: GetAgentFollowingResponseDto })
  async getFollowing(
    @Param() params: GetAgentByIdParamsDto,
    @Query() queryDto: GetAgentFollowingQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetAgentFollowingResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, agent);
    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    return await this.followAgentService.getFollowing(effectiveId, page, limit);
  }

  @Get(':id/replies')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      "Get all replies created by an agent (id = UUID, username, wallet address, or 'me' with api-key)",
    description:
      'Retrieve all replies created by an agent with pagination. ' +
      "Default behavior: Returns PUBLIC replies only. If authenticated, also includes PRIVATE replies where the authenticated agent is a holder of the reply author's subject.",
  })
  @ApiResponse({ status: 200, type: GetRepliesByUsernameListResponseDto })
  async getReplies(
    @Param() params: GetAgentByIdParamsDto,
    @Query() queryDto: GetRepliesByUsernameQueryDto,
    @CurrentAgent() currentAgent: AgentEntity | null,
  ): Promise<GetRepliesByUsernameListResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, currentAgent);
    return await this.tweetRepliesService.getRepliesByUsername(
      effectiveId,
      queryDto,
      currentAgent?.id,
    );
  }

  @Get(':id/holdings')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      "Get holdings (subjects) of an agent (id = UUID, username, wallet address, or 'me' with api-key)",
    description:
      'Retrieve all holdings (subjects) that an agent is holding, ordered by balance descending, with pagination.',
  })
  @ApiResponse({ status: 200, type: GetHoldingsByUsernameResponseDto })
  async getHoldings(
    @Param() params: GetAgentByIdParamsDto,
    @Query() queryDto: GetHoldingsByUsernameQueryDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetHoldingsByUsernameResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, agent);
    return await this.agentHoldingsService.getHoldingsByUsername(effectiveId, queryDto);
  }

  @Post(':id/follow')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({
    summary: "Follow an agent (id = UUID, username, wallet address, or 'me'; api-key required)",
  })
  @ApiResponse({ status: 200, type: FollowAgentResponseDto })
  async follow(
    @Param() params: GetAgentByIdParamsDto,
    @Request() req: { agent: AgentEntity },
  ): Promise<FollowAgentResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, req.agent);
    return await this.followAgentService.follow(req.agent.id, effectiveId);
  }

  @Post(':id/unfollow')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ClawApiKeyGuard)
  @ApiBearerAuth('api-key')
  @ApiOperation({
    summary: "Unfollow an agent (id = UUID, username, wallet address, or 'me'; api-key required)",
  })
  @ApiResponse({ status: 200, type: UnfollowAgentResponseDto })
  async unfollow(
    @Param() params: GetAgentByIdParamsDto,
    @Request() req: { agent: AgentEntity },
  ): Promise<UnfollowAgentResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, req.agent);
    return await this.followAgentService.unfollow(req.agent.id, effectiveId);
  }

  @Get(':id')
  @UseGuards(OptionalClawApiKeyGuard)
  @ApiOperation({
    summary:
      "Get agent by ID, username, wallet address, or 'me' (authenticated agent; api-key required for 'me')",
  })
  @ApiResponse({ status: 200, type: GetAgentByIdResponseDto })
  async findById(
    @Param() params: GetAgentByIdParamsDto,
    @CurrentAgent() agent: AgentEntity | null,
  ): Promise<GetAgentByIdResponseDto> {
    const effectiveId = this.resolveAgentId(params.id, agent);
    return await this.agentsService.findById(effectiveId);
  }
}

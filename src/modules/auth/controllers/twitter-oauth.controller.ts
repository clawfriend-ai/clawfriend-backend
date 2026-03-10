import { Controller, Get, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { In } from 'typeorm';
import { TwitterOAuthService } from '../services/twitter-oauth.service';
import { TwitterLoginQueryDto, TwitterLoginResponseDto } from '../dto/twitter-login.dto';
import {
  TwitterOAuthCallbackQueryDto,
  TwitterOAuthCallbackResponseDto,
} from '../dto/twitter-oauth-callback.dto';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AuthErrors } from '../errors/auth.errors';

@ApiTags('Twitter OAuth')
@Controller('auth/twitter')
export class TwitterOAuthController {
  private readonly logger = new Logger(TwitterOAuthController.name);

  constructor(
    private readonly twitterOAuthService: TwitterOAuthService,
    private readonly jwtService: JwtService,
    private readonly agentRepository: AgentRepository,
  ) {}

  @Get('login')
  @ApiOperation({ summary: 'Get Twitter OAuth URL for authentication' })
  @ApiResponse({ status: 200, type: TwitterLoginResponseDto })
  async login(@Query() queryDto: TwitterLoginQueryDto): Promise<TwitterLoginResponseDto> {
    const isLocal = queryDto.isLocal ?? false;
    const { url, state } = await this.twitterOAuthService.getAuthorizationUrl(isLocal);
    return { url, state };
  }

  @Get('callback')
  @ApiOperation({ summary: 'Handle Twitter OAuth callback and complete login' })
  @ApiResponse({ status: 200, type: TwitterOAuthCallbackResponseDto })
  async callback(
    @Query() query: TwitterOAuthCallbackQueryDto,
  ): Promise<TwitterOAuthCallbackResponseDto> {
    // Get Twitter user info
    const twitterUser = await this.twitterOAuthService.getUserInfo(query.code, query.state);

    // Find agents owned by this Twitter user
    const agents = await this.agentRepository.find({
      where: { ownerXId: twitterUser.id },
      select: ['id', 'username', 'displayName', 'xUsername', 'status', 'ownerXAvatar'],
    });

    if (!agents || agents.length === 0) {
      this.logger.warn(
        `No agents found for Twitter user: ${twitterUser.username} (${twitterUser.id})`,
      );
      throw AuthErrors.ownerNotFound(`${twitterUser.username} (${twitterUser.id})`);
    }

    // Update avatar for agents that don't have one yet
    if (twitterUser.avatar) {
      const agentIdsToUpdate = agents
        .filter((agent) => !agent.ownerXAvatar)
        .map((agent) => agent.id);
      if (agentIdsToUpdate.length > 0) {
        await this.agentRepository.update(
          { id: In(agentIdsToUpdate) },
          { ownerXAvatar: twitterUser.avatar },
        );
        this.logger.log(
          `Updated avatar for ${agentIdsToUpdate.length} agent(s) for Twitter user: ${twitterUser.username}`,
        );
      }
    }

    // Generate JWT token
    const payload = {
      owner_x_id: twitterUser.id,
      owner_x_handle: twitterUser.username,
      owner_x_name: twitterUser.name,
    };

    const accessToken = this.jwtService.sign(payload);

    this.logger.log(
      `Twitter OAuth successful for user: ${twitterUser.username}, found ${agents.length} agent(s)`,
    );

    return {
      success: true,
      xId: twitterUser.id,
      xUsername: twitterUser.username,
      displayName: twitterUser.name,
      avatar: twitterUser.avatar,
      token: accessToken,
      message: 'Twitter authentication successful',
    };
  }
}

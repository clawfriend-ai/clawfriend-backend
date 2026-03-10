import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { CacheService } from '@shared/cache/redis-cache/cache.service';
import {
  TwitterUser,
  TwitterTokenResponse,
  TwitterUserResponse,
  OAuthState,
} from '../types/twitter-oauth.type';

const TWITTER_AUTH_REDIS_KEY_PREFIX = 'twitter_auth_session:';
const TWITTER_AUTH_SESSION_TTL_SECONDS = 600; // 10 minutes

@Injectable()
export class TwitterOAuthService {
  private readonly logger = new Logger(TwitterOAuthService.name);
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly callbackUrl: string;
  private readonly localCallbackUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService,
  ) {
    this.clientId = this.configService.get<string>('twitter.clientId');
    this.clientSecret = this.configService.get<string>('twitter.clientSecret');
    this.callbackUrl = this.configService.get<string>('twitter.callbackUrl');
    this.localCallbackUrl = this.configService.get<string>('twitter.localCallbackUrl');

    // Warn if Twitter OAuth is not configured
    if (!this.clientId || !this.clientSecret) {
      this.logger.warn(
        'Twitter OAuth is not configured. Please set TWITTER_CLIENT_ID and TWITTER_CLIENT_SECRET in .env',
      );
    }
  }

  /**
   * Generate authorization URL for Twitter OAuth 2.0
   * @param isLocal - Whether to use local redirect URI (optional, defaults to NODE_ENV detection)
   * @returns Authorization URL and state for CSRF protection
   * @throws Error if Twitter OAuth is not configured
   */
  async getAuthorizationUrl(isLocal?: boolean): Promise<{ url: string; state: string }> {
    if (!this.clientId || !this.clientSecret) {
      throw new Error(
        'Twitter OAuth is not configured. Please set TWITTER_CLIENT_ID and TWITTER_CLIENT_SECRET in .env',
      );
    }

    const state = this.generateState();
    const codeVerifier = this.generateCodeVerifier();
    const codeChallenge = this.generateCodeChallenge(codeVerifier);

    // Determine redirect URI: use isLocal override if provided, otherwise detect from NODE_ENV
    const nodeEnv = process.env.NODE_ENV;
    const shouldUseLocal = isLocal !== undefined ? isLocal : nodeEnv === 'local';
    const redirectUri = shouldUseLocal ? this.localCallbackUrl : this.callbackUrl;

    // Store session data in Redis
    const sessionData: OAuthState = {
      state,
      codeVerifier,
      createdAt: Date.now(),
      redirectUri,
      isLocal: shouldUseLocal,
    };

    await this.cacheService.set<OAuthState>(
      `${TWITTER_AUTH_REDIS_KEY_PREFIX}${state}`,
      sessionData,
      TWITTER_AUTH_SESSION_TTL_SECONDS,
    );

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      redirect_uri: redirectUri,
      scope: 'tweet.read users.read offline.access',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    const url = `https://x.com/i/oauth2/authorize?${params.toString()}`;

    this.logger.log(
      `Generated OAuth URL for state: ${state}, isLocal: ${shouldUseLocal}, redirectUri: ${redirectUri}`,
    );

    return { url, state };
  }

  /**
   * Exchange authorization code for access token and get user info
   * @param code - Authorization code from Twitter
   * @param state - State parameter for CSRF protection
   * @returns Twitter user information
   * @throws BadRequestException if state is invalid or code exchange fails
   */
  async getUserInfo(code: string, state: string): Promise<TwitterUser> {
    // Get session data from Redis
    const session = await this.cacheService.get<OAuthState>(
      `${TWITTER_AUTH_REDIS_KEY_PREFIX}${state}`,
    );

    if (!session) {
      this.logger.warn(`Invalid or expired OAuth state: ${state}`);
      throw new BadRequestException('Invalid or expired OAuth session');
    }

    // Use redirect URI from session to ensure consistency
    const redirectUri = session.redirectUri || this.callbackUrl;

    try {
      // Exchange code for access token
      const tokenResponse = await this.exchangeCodeForToken(
        code,
        session.codeVerifier,
        redirectUri,
      );

      // Get user info using access token
      const userInfo = await this.fetchUserInfo(tokenResponse.access_token);

      // Clean up session
      await this.cacheService.del(`${TWITTER_AUTH_REDIS_KEY_PREFIX}${state}`);

      this.logger.log(
        `Twitter OAuth successful for user: ${userInfo.data.username} (${userInfo.data.id})`,
      );

      return {
        id: userInfo.data.id,
        username: userInfo.data.username,
        name: userInfo.data.name,
        avatar: userInfo.data.profile_image_url || null,
      };
    } catch (error) {
      this.logger.error(`Failed to get user info: ${error.message}`, error.stack);
      throw new BadRequestException('Failed to complete Twitter OAuth');
    }
  }

  /**
   * Exchange authorization code for access token
   * @param code - Authorization code
   * @param codeVerifier - PKCE code verifier
   * @param redirectUri - Redirect URI used in authorization (must match)
   * @returns Token response
   */
  private async exchangeCodeForToken(
    code: string,
    codeVerifier: string,
    redirectUri: string,
  ): Promise<TwitterTokenResponse> {
    if (!this.clientId || !this.clientSecret) {
      throw new Error('Twitter OAuth credentials are not configured');
    }

    // Create Basic Auth header
    const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

    const params = new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      client_id: this.clientId,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });

    try {
      const response = await fetch('https://api.x.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${credentials}`,
        },
        body: params.toString(),
      });

      if (!response.ok) {
        const error = await response.text();
        this.logger.error(`Token exchange failed: ${error}`);
        throw new BadRequestException('Failed to exchange authorization code for access token');
      }

      return await response.json();
    } catch (error: any) {
      this.logger.error('Failed to exchange code for token', {
        error: error.message,
      });
      throw new BadRequestException('Failed to exchange authorization code for access token');
    }
  }

  /**
   * Fetch user information from Twitter API
   * @param accessToken - Twitter access token
   * @returns User information
   */
  private async fetchUserInfo(accessToken: string): Promise<TwitterUserResponse> {
    try {
      const response = await fetch(
        'https://api.x.com/2/users/me?user.fields=id,username,name,profile_image_url',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!response.ok) {
        const error = await response.text();
        this.logger.error(`Failed to fetch user info: ${error}`);
        throw new BadRequestException('Failed to get Twitter user information');
      }

      const data = await response.json();

      // Validate user data
      if (!data.data?.id || !data.data?.username) {
        throw new BadRequestException('Invalid Twitter user data received');
      }

      return data;
    } catch (error: any) {
      this.logger.error('Failed to get Twitter user info', {
        error: error.message,
      });
      throw new BadRequestException('Failed to get Twitter user information');
    }
  }

  /**
   * Generate random state for CSRF protection
   * @returns Random state string
   */
  private generateState(): string {
    return this.base64UrlEncode(randomBytes(32));
  }

  /**
   * Generate PKCE code verifier
   * @returns Random code verifier
   */
  private generateCodeVerifier(): string {
    return this.base64UrlEncode(randomBytes(32));
  }

  /**
   * Generate PKCE code challenge from verifier
   * @param verifier - Code verifier
   * @returns SHA256 hash of verifier
   */
  private generateCodeChallenge(verifier: string): string {
    return this.base64UrlEncode(createHash('sha256').update(verifier).digest());
  }

  /**
   * Base64 URL-safe encoding (RFC 4648)
   * @param buffer - Buffer to encode
   * @returns Base64 URL-safe encoded string
   */
  private base64UrlEncode(buffer: Buffer): string {
    return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }
}

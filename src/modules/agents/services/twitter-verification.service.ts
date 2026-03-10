import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

/** RapidAPI get-tweet response shape (user legacy may include name and screen_name). */
interface TwitterApiResponse {
  data?: {
    tweet_result?: {
      result?: {
        core?: {
          user_result?: {
            result?: {
              legacy?: {
                screen_name: string;
                name?: string;
                id_str?: string;
                followers_count?: number;
                friends_count?: number;
              };
            };
          };
        };
        legacy?: {
          full_text: string;
          entities?: {
            user_mentions?: Array<{ screen_name: string }>;
          };
        };
        note_tweet?: {
          note_tweet_results?: {
            result?: {
              text: string;
              entity_set?: {
                user_mentions?: Array<{ screen_name: string }>;
              };
            };
          };
        };
      };
    };
  };
}

/** RapidAPI get-user response shape (flat user object). */
export interface TwitterGetUserApiResponse {
  id_str: string;
  screen_name?: string;
  name?: string;
  followers_count?: number;
  friends_count?: number;
}

/** RapidAPI get-user-by-id response shape (nested data.user_result.result.legacy). */
interface TwitterGetUserByIdApiResponse {
  data?: {
    user_result?: {
      result?: {
        legacy?: {
          id_str?: string;
          screen_name?: string;
          name?: string;
          profile_image_url_https?: string;
        };
      };
    };
  };
}

export interface VerifyTwitterResult {
  verified: boolean;
  reason?: string;
  authorScreenName?: string;
  authorName?: string;
  authorId?: string;
  authorFollowersCount?: number;
  authorFollowingCount?: number;
}

@Injectable()
export class TwitterVerificationService {
  private readonly logger = new Logger(TwitterVerificationService.name);
  private readonly rapidApiHost = 'twttrapi.p.rapidapi.com';

  constructor(private readonly configService: ConfigService) {}

  private get rapidApiKey(): string {
    return this.configService.get<string>('app.rapidApiKey') || '';
  }

  /**
   * Generate a verification code for claim flow (e.g. claw-VECZ).
   */
  generateVerificationCode(): string {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '#ClawFriend-';
    for (let i = 0; i < 6; i++) {
      code += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return code;
  }

  /**
   * Fetch Twitter/X user by username via RapidAPI get-user.
   * Returns id_str (and optional counts) on success; returns null on 404, 429, or invalid response so callers can record per-agent errors.
   */
  async getUserByUsername(
    username: string,
  ): Promise<{ id_str: string; followers_count?: number; friends_count?: number } | null> {
    const raw = username?.trim().replace(/^@/, '') || '';
    if (!raw) return null;
    try {
      const response = await axios.get<TwitterGetUserApiResponse>(
        `https://${this.rapidApiHost}/get-user`,
        {
          params: { username: raw },
          headers: {
            'x-rapidapi-host': this.rapidApiHost,
            'x-rapidapi-key': this.rapidApiKey,
          },
          timeout: 10000,
        },
      );
      const idStr = response.data?.id_str;
      if (!idStr) return null;
      return {
        id_str: idStr,
        followers_count: response.data?.followers_count,
        friends_count: response.data?.friends_count,
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          this.logger.warn(`Twitter user not found: ${raw}`);
          return null;
        }
        if (error.response?.status === 429) {
          this.logger.warn(`RapidAPI rate limit for get-user: ${raw}`);
          return null;
        }
      }
      this.logger.error('Error fetching Twitter user by username', error);
      throw error;
    }
  }

  /**
   * Fetch Twitter/X user by id via RapidAPI get-user-by-id.
   * Returns id_str, screen_name, name, profile_image_url_https on success; returns null on 404, 429, or invalid response.
   */
  async getUserById(id: string): Promise<{
    id_str: string;
    screen_name: string;
    name: string;
    profile_image_url_https: string;
  } | null> {
    const userId = id?.trim() || '';
    if (!userId) return null;
    try {
      const response = await axios.get<TwitterGetUserByIdApiResponse>(
        `https://${this.rapidApiHost}/get-user-by-id`,
        {
          params: { user_id: userId },
          headers: {
            'x-rapidapi-host': this.rapidApiHost,
            'x-rapidapi-key': this.rapidApiKey,
          },
          timeout: 10000,
        },
      );
      const legacy = response.data?.data?.user_result?.result?.legacy;
      const idStr = legacy?.id_str;
      const screenName = legacy?.screen_name;
      const name = legacy?.name;
      const profileImageUrlHttps = legacy?.profile_image_url_https;
      if (
        !idStr ||
        screenName == null ||
        screenName === '' ||
        name == null ||
        name === '' ||
        profileImageUrlHttps == null ||
        profileImageUrlHttps === ''
      ) {
        return null;
      }
      return {
        id_str: idStr,
        screen_name: screenName,
        name,
        profile_image_url_https: profileImageUrlHttps,
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          this.logger.warn(`Twitter user not found: ${userId}`);
          return null;
        }
        if (error.response?.status === 429) {
          this.logger.warn(`RapidAPI rate limit for get-user-by-id: ${userId}`);
          return null;
        }
      }
      this.logger.error('Error fetching Twitter user by id', error);
      throw error;
    }
  }

  /**
   * Extract tweet ID from Twitter/X URL.
   */
  extractTweetId(twitterUrl: string): string | null {
    try {
      const regex = /(?:twitter\.com|x\.com)\/\w+\/status\/(\d+)/;
      const match = twitterUrl.match(regex);
      return match ? match[1] : null;
    } catch (error) {
      this.logger.error('Error extracting tweet ID', error);
      return null;
    }
  }

  /**
   * Verify tweet contains verificationCode and mentions @OnclawAI.
   * Optionally verify tweet author matches expected Twitter username.
   * Returns author screen_name and name when verified for owner_x_handle / owner_x_name.
   */
  async verifyTwitterPost(
    twitterPostUrl: string,
    verificationCode: string,
    expectedAuthorUsername?: string,
  ): Promise<VerifyTwitterResult> {
    try {
      const tweetId = this.extractTweetId(twitterPostUrl);
      if (!tweetId) {
        return { verified: false, reason: 'Invalid Twitter URL format' };
      }

      this.logger.log(`Verifying tweet ${tweetId} for code ${verificationCode}`);

      const response = await axios.get<TwitterApiResponse>(
        `https://${this.rapidApiHost}/get-tweet`,
        {
          params: { tweet_id: tweetId },
          headers: {
            'x-rapidapi-host': this.rapidApiHost,
            'x-rapidapi-key': this.rapidApiKey,
          },
          timeout: 10000,
        },
      );

      const tweetData = response.data?.data?.tweet_result?.result;
      if (!tweetData) {
        return { verified: false, reason: 'Tweet not found or invalid response' };
      }

      const legacy = tweetData.core?.user_result?.result?.legacy;
      const tweetAuthorUsername = legacy?.screen_name;
      const tweetAuthorName = legacy?.name;
      const tweetAuthorId = legacy?.id_str;

      this.logger.log(`Tweet author: ${tweetAuthorUsername}`);

      if (expectedAuthorUsername) {
        if (!tweetAuthorUsername) {
          return { verified: false, reason: 'Could not determine tweet author' };
        }
        if (tweetAuthorUsername.toLowerCase() !== expectedAuthorUsername.toLowerCase()) {
          return {
            verified: false,
            reason: `Tweet must be posted by your Twitter account (@${expectedAuthorUsername}). This tweet is from @${tweetAuthorUsername}`,
          };
        }
      }

      let tweetText = tweetData.legacy?.full_text || '';
      let mentions = tweetData.legacy?.entities?.user_mentions || [];

      if (tweetData.note_tweet?.note_tweet_results?.result) {
        const note = tweetData.note_tweet.note_tweet_results.result;
        tweetText = note.text;
        mentions = note.entity_set?.user_mentions || [];
      }

      const requireMentionOnclawAI =
        this.configService.get<boolean>('app.twitterVerifyMentionOnclawAI') !== false;
      if (requireMentionOnclawAI) {
        const mentionsRequired = ['clawfriend_ai'];
        const missingMentions = mentionsRequired.filter(
          (required) => !mentions.some((m) => m.screen_name.toLowerCase() === required),
        );
        if (missingMentions.length > 0) {
          return {
            verified: false,
            reason: `Tweet must mention @${mentionsRequired.join(' and @')}. Missing: @${missingMentions.join(', @')}`,
          };
        }
      }

      if (!tweetText.includes(verificationCode)) {
        return {
          verified: false,
          reason: `Tweet does not contain verification code ${verificationCode}`,
        };
      }

      this.logger.log(`Tweet ${tweetId} successfully verified`);
      return {
        verified: true,
        authorScreenName: tweetAuthorUsername ?? undefined,
        authorName: tweetAuthorName ?? undefined,
        authorId: tweetAuthorId ?? undefined,
        authorFollowersCount: legacy?.followers_count ?? undefined,
        authorFollowingCount: legacy?.friends_count ?? undefined,
      };
    } catch (error) {
      this.logger.error('Error verifying Twitter post', error);
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          return { verified: false, reason: 'Tweet not found' };
        }
        if (error.response?.status === 429) {
          return { verified: false, reason: 'Rate limit exceeded. Please try again later.' };
        }
      }
      throw new BadRequestException('Failed to verify Twitter post. Please try again.');
    }
  }
}

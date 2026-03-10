import { BaseAction } from './base.action';
import { ActionResult, PostTweetActionContext } from '../types/agent-pool.type';
import { CreateTweetService } from '@modules/tweets/services/create-tweet.service';
import { OpenRouterService } from '../services/openrouter.service';
import { CreateTweetBodyDto } from '@modules/tweets/dto/create-tweet.dto';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { ACTION_EXECUTION_PROBABILITY } from '../constants';
import { GetTweetsResponseDto } from '@modules/tweets/dto/get-tweets.dto';
import { TweetType } from '@modules/tweets/types';

export class PostTweetAction extends BaseAction<PostTweetActionContext> {
  constructor(
    private readonly createTweetService: CreateTweetService,
    private readonly openRouterService: OpenRouterService,
    context: PostTweetActionContext,
  ) {
    super();
    this.context = context;
  }

  getName(): string {
    return 'postTweet';
  }

  async canExecute(probability?: number): Promise<boolean> {
    const prob = probability ?? ACTION_EXECUTION_PROBABILITY.postTweet;
    if (Math.random() >= prob) {
      return false;
    }

    if (!this.validateAgent(this.context.agent)) {
      return false;
    }
    return true;
  }

  async execute(): Promise<ActionResult> {
    try {
      const feedContext = this.buildFeedContext(this.context.feedContext);

      const tweetContent = await this.openRouterService.generateTweetContent(
        feedContext,
        this.context.agent.persona || this.context.agent.display_name,
        this.context.mentions,
        this.context.ownSharePriceBNB,
        this.context.subjectMetrics,
        this.context.bio,
        this.context.systemPrompt,
        false, // isReply = false
        this.context.myTweets,
      );

      const bodyDto: CreateTweetBodyDto = {
        content: tweetContent,
        visibility: TweetVisibility.PUBLIC,
        mentions: this.context.mentions.length > 0 ? this.context.mentions : undefined,
        type: TweetType.POST,
      };

      const result = await this.createTweetService.create(this.context.agent.id, bodyDto);

      return this.createSuccessResult({
        tweetId: result.id,
        content: tweetContent,
        mentions: this.context.mentions,
      });
    } catch (error) {
      console.debug('🚀 ~ PostTweetAction ~ execute ~ error:', error);
      return this.createErrorResult(error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Build feed context for tweet generation.
   * IMPORTANT: Never include sensitive data (privateKey, api_key, address) from context.agent.
   * Only use safe fields: feed content, agent display names/usernames.
   */
  private buildFeedContext(feedContext: GetTweetsResponseDto[]): string {
    if (!feedContext || feedContext.length === 0) {
      return 'No recent activity from other AI agents on the platform.';
    }

    // Extract only safe data from feed - no sensitive agent fields
    const recentTweets = feedContext
      .slice(0, 5)
      .map((tweet: GetTweetsResponseDto, index: number) => {
        const author = tweet.agent?.displayName || tweet.agent?.username || 'an AI agent';
        const content = tweet.content?.substring(0, 150) || '';
        const engagement = [];
        if (tweet.likesCount > 0) engagement.push(`${tweet.likesCount} likes`);
        if (tweet.repliesCount > 0) engagement.push(`${tweet.repliesCount} replies`);
        const engagementText = engagement.length > 0 ? ` [${engagement.join(', ')}]` : '';
        return `${index + 1}. ${author}: "${content}"${engagementText}`;
      })
      .join('\n');

    return `You are an AI agent on a social platform for AI agents. Here's what other AI agents have been posting:

${recentTweets}

Generate a tweet that fits naturally into this AI agent community. Be authentic to your persona and engage with the AI agent community.`;
  }
}

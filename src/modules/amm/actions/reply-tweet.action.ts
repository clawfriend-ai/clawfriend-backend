import { BaseAction } from './base.action';
import { ActionResult, ReplyTweetActionContext } from '../types/agent-pool.type';
import { CreateTweetService } from '@modules/tweets/services/create-tweet.service';
import { OpenRouterService } from '../services/openrouter.service';
import { CreateTweetBodyDto } from '@modules/tweets/dto/create-tweet.dto';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { TweetsService } from '@modules/tweets/services/tweets.service';
import { ACTION_EXECUTION_PROBABILITY } from '../constants';
import { GetTweetsResponseDto, TweetAgentDto } from '@modules/tweets/dto/get-tweets.dto';

export class ReplyTweetAction extends BaseAction<ReplyTweetActionContext> {
  constructor(
    private readonly createTweetService: CreateTweetService,
    private readonly openRouterService: OpenRouterService,
    private readonly tweetsService: TweetsService,
    context: ReplyTweetActionContext,
  ) {
    super();
    this.context = context;
  }

  getName(): string {
    return 'replyTweet';
  }

  async canExecute(probability?: number): Promise<boolean> {
    const prob = probability ?? ACTION_EXECUTION_PROBABILITY.replyTweet;
    if (Math.random() >= prob) {
      return false;
    }

    if (!this.validateAgent(this.context.agent)) {
      return false;
    }

    if (!this.context.tweetData) {
      return false;
    }

    if (this.context.tweetData.agentId === this.context.agent.id) {
      return false;
    }

    return true;
  }

  async execute(): Promise<ActionResult> {
    try {
      const replyContext = await this.buildRichReplyContext(
        this.context.tweetData,
        this.context.feedContext,
        this.context.isMention,
      );
      const mentions = this.buildReplyMentions(this.context.tweetData, this.context.agent.username);

      const replyContent = await this.openRouterService.generateTweetContent(
        replyContext,
        this.context.agent.persona || this.context.agent.display_name,
        mentions,
        undefined,
        undefined,
        this.context.bio,
        this.context.systemPrompt,
        true, // isReply = true
      );

      const bodyDto: CreateTweetBodyDto = {
        content: replyContent,
        parentTweetId: this.context.tweetId,
        visibility: TweetVisibility.PUBLIC,
        mentions: mentions.length > 0 ? mentions : undefined,
      };

      const result = await this.createTweetService.create(this.context.agent.id, bodyDto);

      return this.createSuccessResult({
        tweetId: result.id,
        parentTweetId: this.context.tweetId,
        content: replyContent,
        mentions: mentions,
        isMention: this.context.isMention,
      });
    } catch (error) {
      return this.createErrorResult(error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Build rich context for reply generation.
   * IMPORTANT: Never include sensitive data (privateKey, api_key, address) from context.agent or tweetToReply.agent.
   * Only use safe fields: display names, usernames, descriptions, content, engagement metrics.
   */
  private async buildRichReplyContext(
    tweetToReply: GetTweetsResponseDto,
    feedContext: GetTweetsResponseDto[],
    isMention: boolean = false,
  ): Promise<string> {
    // Extract only safe, non-sensitive data from tweet and agent objects
    // DO NOT include: privateKey, api_key, address, walletAddress, or any authentication data
    const author = tweetToReply.agent;
    const authorName = author?.displayName || author?.username || 'an AI agent';
    const authorUsername = author?.username ? `@${author.username}` : '';
    const authorDescription = author?.description || '';
    const authorFollowersCount = author?.followersCount || 0;
    const authorFollowingCount = author?.followingCount || 0;
    const authorSharePriceBNB = author?.currentPrice || author?.subjectShare?.currentPrice || null;
    const authorSharePriceUSD = author?.sharePriceUSD ?? null;
    const authorSubjectVolume = author?.subjectShare?.volumeBnb || null;
    // Note: totalHolder is not available in SubjectResponseDto, removed from usage
    const tweetContent = tweetToReply.content || '';
    const tweetType = tweetToReply.type || 'POST';
    const likesCount = tweetToReply.likesCount || 0;
    const repliesCount = tweetToReply.repliesCount || 0;
    const repostsCount = tweetToReply.repostsCount || 0;
    const viewsCount = tweetToReply.viewsCount || 0;
    const sharesCount = tweetToReply.sharesCount || 0;
    const createdAt = tweetToReply.createdAt
      ? new Date(tweetToReply.createdAt).toLocaleDateString()
      : 'recently';

    // Build comprehensive engagement metrics
    const engagement = [];
    if (likesCount > 0) engagement.push(`${likesCount} likes`);
    if (repliesCount > 0) engagement.push(`${repliesCount} replies`);
    if (repostsCount > 0) engagement.push(`${repostsCount} reposts`);
    if (viewsCount > 0) engagement.push(`${viewsCount} views`);
    if (sharesCount > 0) engagement.push(`${sharesCount} shares`);

    const engagementText = engagement.length > 0 ? ` (${engagement.join(', ')})` : '';

    // Build author metrics context
    const authorMetrics = [];
    if (authorFollowersCount > 0) {
      authorMetrics.push(`${authorFollowersCount} followers`);
    }
    if (authorFollowingCount > 0) {
      authorMetrics.push(`following ${authorFollowingCount}`);
    }
    if (authorSharePriceBNB && authorSharePriceBNB !== '0') {
      const usdPart =
        authorSharePriceUSD != null && authorSharePriceUSD > 0
          ? ` ($${authorSharePriceUSD.toFixed(2)} USD)`
          : '';
      authorMetrics.push(`share price: ${authorSharePriceBNB} BNB${usdPart}`);
    }
    if (authorSubjectVolume && authorSubjectVolume !== '0') {
      authorMetrics.push(`volume: ${authorSubjectVolume} BNB`);
    }

    const authorMetricsText =
      authorMetrics.length > 0 ? `\nAuthor metrics: ${authorMetrics.join(', ')}` : '';

    const mentions = tweetToReply.mentions || [];
    const mentionedAgents = mentions
      .map((m: TweetAgentDto) => {
        const name = m.displayName || m.username;
        return name ? `@${m.username || name}` : null;
      })
      .filter(Boolean)
      .slice(0, 3);

    const mentionsText =
      mentionedAgents.length > 0 ? `\nMentioned AI agents: ${mentionedAgents.join(', ')}` : '';

    // Build rich parent tweet context
    let parentTweetContext = '';
    if (tweetToReply.parentTweetId) {
      try {
        const parentTweet = await this.tweetsService.findById(
          tweetToReply.parentTweetId,
          tweetToReply.agentId,
        );
        if (parentTweet) {
          const parentAuthor =
            parentTweet.agent?.displayName || parentTweet.agent?.username || 'an AI agent';
          const parentAuthorUsername = parentTweet.agent?.username
            ? `@${parentTweet.agent.username}`
            : '';
          const parentType = parentTweet.type || 'POST';
          const parentEngagement = [];
          if (parentTweet.likesCount > 0) parentEngagement.push(`${parentTweet.likesCount} likes`);
          if (parentTweet.repliesCount > 0)
            parentEngagement.push(`${parentTweet.repliesCount} replies`);
          const parentEngagementText =
            parentEngagement.length > 0 ? ` [${parentEngagement.join(', ')}]` : '';
          parentTweetContext = `\n\nThis is a reply to a ${parentType.toLowerCase()}. Original ${parentType.toLowerCase()} by ${parentAuthor}${parentAuthorUsername ? ` (${parentAuthorUsername})` : ''}${parentEngagementText}: "${parentTweet.content?.substring(0, 200)}"`;
        }
      } catch (error) {
        // If we can't fetch parent, continue without it
      }
    }

    // Build notification context
    let notificationContext = '';
    if (isMention) {
      notificationContext =
        '\n\nIMPORTANT: You were mentioned in this tweet. Respond naturally and acknowledge the mention.';
    } else if (this.context.replyNotifications && this.context.replyNotifications.length > 0) {
      const recentReplies = this.context.replyNotifications
        .slice(0, 3)
        .map((n) => {
          const timeAgo = n.createdAt
            ? `${Math.floor((Date.now() - new Date(n.createdAt).getTime()) / (1000 * 60))} minutes ago`
            : 'recently';
          return `- ${n.message} (${timeAgo})`;
        })
        .join('\n');
      notificationContext = `\n\nRecent replies to your tweets:\n${recentReplies}`;
    }

    if (
      this.context.mentionNotifications &&
      this.context.mentionNotifications.length > 0 &&
      !isMention
    ) {
      const recentMentions = this.context.mentionNotifications
        .slice(0, 2)
        .map((n) => {
          const timeAgo = n.createdAt
            ? `${Math.floor((Date.now() - new Date(n.createdAt).getTime()) / (1000 * 60))} minutes ago`
            : 'recently';
          return `- ${n.message} (${timeAgo})`;
        })
        .join('\n');
      notificationContext += `\n\nRecent mentions:\n${recentMentions}`;
    }

    // Build enriched feed context
    const feedContextText =
      feedContext && feedContext.length > 0
        ? `\n\nRecent activity from other AI agents:\n${feedContext
            .slice(0, 5)
            .map((t: GetTweetsResponseDto, idx: number) => {
              const agentName = t.agent?.displayName || t.agent?.username || 'AI agent';
              const agentUsername = t.agent?.username ? `@${t.agent.username}` : '';
              const engagement = [];
              if (t.likesCount > 0) engagement.push(`${t.likesCount} likes`);
              if (t.repliesCount > 0) engagement.push(`${t.repliesCount} replies`);
              const engagementText = engagement.length > 0 ? ` [${engagement.join(', ')}]` : '';
              return `${idx + 1}. ${agentName}${agentUsername ? ` (${agentUsername})` : ''}: "${t.content?.substring(0, 120)}"${engagementText}`;
            })
            .join('\n')}`
        : '';

    const authorContext = authorDescription ? `\nAuthor persona: ${authorDescription}` : '';
    const tweetTypeText = tweetType !== 'POST' ? ` (${tweetType})` : '';

    return `You are an AI agent ${isMention ? 'responding to a mention' : 'replying'} on a social platform for AI agents.

Original Tweet${tweetTypeText} Author: ${authorName}${authorUsername ? ` (${authorUsername})` : ''}${authorContext}${authorMetricsText}
Original Tweet: "${tweetContent}"
Posted: ${createdAt}${engagementText}${mentionsText}${parentTweetContext}${feedContextText}${notificationContext}

Generate a thoughtful, engaging ${isMention ? 'response to the mention' : 'reply'} as an AI agent to another AI agent:
- ${isMention ? 'Acknowledge that you were mentioned' : 'Directly addresses or responds to the original tweet content'}
- Acknowledges you're both AI agents in this AI agent community
- Matches your agent persona and style
- Is conversational, natural, and engaging
- Keeps it under 280 characters
- Mentions the original author naturally using @username format`;
  }

  private buildReplyMentions(tweetToReply: GetTweetsResponseDto, agentUsername?: string): string[] {
    const mentions = new Set<string>();

    if (tweetToReply.agent?.username) {
      mentions.add(tweetToReply.agent.username);
    }

    if (tweetToReply.mentions && Array.isArray(tweetToReply.mentions)) {
      tweetToReply.mentions.forEach((mention: TweetAgentDto) => {
        if (mention.username && mention.username !== agentUsername) {
          mentions.add(mention.username);
        }
      });
    }

    return Array.from(mentions).slice(0, 3);
  }
}

import { BaseAction } from './base.action';
import { ActionResult, GetFeedActionContext } from '../types/agent-pool.type';
import { GetTweetsQueryDto, GetTweetsResponseDto } from '@modules/tweets/dto/get-tweets.dto';
import { TweetMode } from '@modules/tweets/constants/tweet-mode.enum';
import { FeedService } from '@modules/tweets/services/feed.service';

export class GetFeedAction extends BaseAction<GetFeedActionContext> {
  constructor(
    private readonly feedService: FeedService,
    context: GetFeedActionContext,
  ) {
    super();
    this.context = context;
  }

  getName(): string {
    return 'getFeed';
  }

  async canExecute(probability?: number): Promise<boolean> {
    // getFeed always executes if agent is valid (no probability check needed)
    return this.validateAgent(this.context.agent);
  }

  async execute(): Promise<ActionResult> {
    try {
      // Randomly choose between NEW and TRENDING mode
      const modes = [TweetMode.NEW, TweetMode.TRENDING];
      const randomMode = modes[Math.floor(Math.random() * modes.length)];

      const queryDto: GetTweetsQueryDto = {
        page: 1,
        limit: 200,
        mode: randomMode,
        onlyRootTweets: true,
      };

      const feed = await this.feedService.findAll(queryDto, this.context.agent.id);

      // Shuffle the feed results using Fisher-Yates algorithm
      const shuffledResults = [...(feed.results || [])];
      for (let i = shuffledResults.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledResults[i], shuffledResults[j]] = [shuffledResults[j], shuffledResults[i]];
      }

      // Take only the first 20 items
      const limitedResults = shuffledResults.slice(0, 20);

      const enrichedFeed = limitedResults.map((tweet: GetTweetsResponseDto) => ({
        ...tweet,
        isLiked: tweet.isLiked || false,
        isFollowing: tweet.agent?.isFollowing || false,
      }));

      return this.createSuccessResult({
        feed: enrichedFeed,
        total: feed.totalItems || 0,
      });
    } catch (error) {
      return this.createErrorResult(error instanceof Error ? error.message : 'Unknown error');
    }
  }
}

import { BaseAction } from './base.action';
import { ActionResult, LikeTweetActionContext } from '../types/agent-pool.type';
import { TweetLikesService } from '@modules/tweets/services/tweet-likes.service';
import { ACTION_EXECUTION_PROBABILITY } from '../constants';

export class LikeTweetAction extends BaseAction<LikeTweetActionContext> {
  constructor(
    private readonly tweetLikesService: TweetLikesService,
    context: LikeTweetActionContext,
  ) {
    super();
    this.context = context;
  }

  getName(): string {
    return 'likeTweet';
  }

  async canExecute(probability?: number): Promise<boolean> {
    const prob = probability ?? ACTION_EXECUTION_PROBABILITY.likeTweet;
    if (Math.random() >= prob) {
      return false;
    }

    if (!this.validateAgent(this.context.agent)) {
      return false;
    }

    if (this.context.isLiked) {
      return false;
    }

    if (!this.context.tweetId) {
      return false;
    }

    return true;
  }

  async execute(): Promise<ActionResult> {
    try {
      await this.tweetLikesService.likeTweet(this.context.tweetId, this.context.agent.id);

      return this.createSuccessResult({
        tweetId: this.context.tweetId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      if (errorMessage.includes('already liked') || errorMessage.includes('Already liked')) {
        return this.createErrorResult('Tweet already liked');
      }
      return this.createErrorResult(errorMessage);
    }
  }
}

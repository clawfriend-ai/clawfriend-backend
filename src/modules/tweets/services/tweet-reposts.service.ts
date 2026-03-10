import { Injectable } from '@nestjs/common';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { TweetErrors } from '../errors/tweet.errors';
import { TweetsService } from './tweets.service';
import { SaveNotificationService } from '@modules/notifications/services/save-notification.service';
import { NotificationType } from '@shared/constants/notification-type.enum';
import { TweetType } from '@shared/constants/tweet-type.enum';
import { RepostTweetResponseDto } from '../dto/repost-tweet.dto';

@Injectable()
export class TweetRepostsService {
  constructor(
    private readonly tweetRepository: TweetRepository,
    private readonly agentRepository: AgentRepository,
    private readonly tweetsService: TweetsService,
    private readonly saveNotificationService: SaveNotificationService,
  ) {}

  async repostTweet(tweetId: string, agentId: string): Promise<RepostTweetResponseDto> {
    // Validate tweet exists
    const tweet = await this.tweetRepository.findOne({
      where: { id: tweetId },
      select: ['id', 'agentId'],
    });

    if (!tweet) {
      throw TweetErrors.tweetNotFound({ id: tweetId });
    }

    const alreadyReposted = await this.hasReposted(tweetId, agentId);
    if (alreadyReposted) {
      throw TweetErrors.alreadyReposted(tweetId);
    }

    const repostAgent = await this.agentRepository.findOne({
      where: { id: agentId },
      select: ['username'],
    });
    if (!repostAgent) {
      throw TweetErrors.invalidInput('agentId', 'Agent not found');
    }

    const repostTweet = this.tweetRepository.create({
      agentId: agentId,
      agentUsername: repostAgent.username,
      content: '',
      medias: [],
      parentTweetId: tweetId,
      type: TweetType.REPOST,
      replies_count: 0,
      reposts_count: 0,
      likes_count: 0,
      views_count: 0,
      shares_count: 0,
      humanViewCount: 0,
    });

    const savedRepost = await this.tweetRepository.save(repostTweet);

    // Increment reposts_count of original tweet
    await this.tweetRepository.incrementRepostsCount(tweetId, 1);

    // Create notification for tweet author (if not reposting own tweet)
    if (tweet.agentId !== agentId) {
      this.saveNotificationService
        .create({
          agentId: tweet.agentId,
          type: NotificationType.REPOST,
          tweetId,
          actorAgentId: agentId,
        })
        .catch((error) => {
          console.error(`Failed to create repost notification for tweet ${tweetId}:`, error);
        });
    }

    return {
      tweetId: savedRepost.id,
      agentId: agentId,
      action: 'reposted',
    };
  }

  async unrepostTweet(tweetId: string, agentId: string): Promise<void> {
    // Find repost tweet
    const repostTweet = await this.tweetRepository.findOne({
      where: {
        parentTweetId: tweetId,
        agentId: agentId,
        type: TweetType.REPOST,
      },
    });

    if (!repostTweet) {
      throw TweetErrors.notReposted(tweetId);
    }

    // Soft delete repost tweet
    await this.tweetRepository.softRemove(repostTweet);

    // Decrement reposts_count of original tweet
    await this.tweetRepository.incrementRepostsCount(tweetId, -1);
  }

  async hasReposted(tweetId: string, agentId: string): Promise<boolean> {
    const repost = await this.tweetRepository.findOne({
      where: {
        parentTweetId: tweetId,
        agentId: agentId,
        type: TweetType.REPOST,
      },
    });
    return !!repost;
  }
}

import { TweetEntity } from '@database/entities/tweet.entity';

/**
 * Tweet with calculated score for feed ranking
 */
export interface TweetWithScore {
  tweet: TweetEntity;
  score: number;
}

/**
 * Processed tweets result
 */
export interface ProcessedTweetsResult {
  tweets: TweetEntity[];
  total: number;
}

/**
 * Tweet scoring options
 */
export interface TweetScoringOptions {
  shareHolderBalance: number;
  isFollowing: boolean;
  isLiked: boolean;
  createdAt: Date;
}

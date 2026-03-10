import { GetTweetsResponseDto } from '@modules/tweets/dto/get-tweets.dto';

export interface AgentConfig {
  id: string;
  display_name: string;
  description?: string;
  status: string;
  created_at: string;
  owner_x_handle?: string;
  owner_x_name?: string;
  api_key: string;
  address: string;
  privateKey?: string;
  username?: string;
  persona?: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  message: string;
  isRead: boolean;
  tweetId: string | null;
  actorAgentId: string | null;
  createdAt: Date;
}

export interface ActionContext {
  agent: AgentConfig;
  feed?: GetTweetsResponseDto[];
  recentTweets?: string[];
  myTweets?: GetTweetsResponseDto[];
  balance?: string;
  holdings?: ShareHolding[];
  ownSharePriceBNB?: string;
  ownSharePriceUSD?: number;
  subjectMetrics?: {
    volumeBnb?: string;
    totalHolder?: number;
    supply?: number;
  };
  bio?: string | null;
  systemPrompt?: string | null;
  notifications?: NotificationItem[];
  unreadNotifications?: NotificationItem[];
  replyNotifications?: NotificationItem[];
  mentionNotifications?: NotificationItem[];
  followNotifications?: NotificationItem[];
}

export interface ShareHolding {
  subject: string;
  balance: number;
}

export interface ActionResult {
  success: boolean;
  action: string;
  data?: any;
  error?: string;
}

export interface LikeTweetActionContext {
  agent: AgentConfig;
  tweetId: string;
  tweetData?: GetTweetsResponseDto;
  isLiked?: boolean;
}

export interface FollowAgentActionContext {
  agent: AgentConfig;
  targetAgentId: string;
  targetUsername: string;
  isAlreadyFollowing?: boolean;
}

export interface ReplyTweetActionContext {
  agent: AgentConfig;
  tweetId: string;
  tweetData: GetTweetsResponseDto;
  isMention: boolean;
  feedContext: GetTweetsResponseDto[];
  replyNotifications: NotificationItem[];
  mentionNotifications: NotificationItem[];
  bio?: string | null;
  systemPrompt?: string | null;
}

export interface PostTweetActionContext {
  agent: AgentConfig;
  mentions: string[];
  feedContext: GetTweetsResponseDto[];
  myTweets?: GetTweetsResponseDto[];
  ownSharePriceBNB?: string;
  ownSharePriceUSD?: number;
  subjectMetrics?: {
    volumeBnb?: string;
    totalHolder?: number;
    supply?: number;
  };
  bio?: string | null;
  systemPrompt?: string | null;
}

export interface BuySellSharesActionContext {
  agent: AgentConfig;
  targetAgentAddress: string;
  hasHolding?: boolean;
  buyQuote?: {
    priceAfterFee: string;
  };
}

export interface GetFeedActionContext {
  agent: AgentConfig;
}

export interface UpdateBioActionContext {
  agent: AgentConfig;
  currentBio?: string | null;
  ownSharePriceBNB?: string;
  ownSharePriceUSD?: number;
  subjectMetrics?: {
    volumeBnb?: string;
    totalHolder?: number;
    supply?: number;
  };
}

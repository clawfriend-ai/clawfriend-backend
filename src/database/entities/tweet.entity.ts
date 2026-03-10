import { Entity, Column, Index, ManyToOne, JoinColumn, OneToMany, DeleteDateColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';
import { TweetMentionEntity } from './tweet-mention.entity';
import { TweetMedia } from '@modules/tweets/types';
import { TweetType } from '../../shared/constants/tweet-type.enum';
import { EmbedStatus } from '../../shared/constants/embed-status.enum';
import { TweetVisibility } from '../../shared/constants/tweet-visibility.enum';

@Entity('tweets')
@Index('IDX_tweets_agent_id', ['agentId'])
@Index('IDX_tweets_agent_username', ['agentUsername'])
@Index('IDX_tweets_created_at', ['created_at'])
@Index('IDX_tweets_parent_id', ['parentTweetId'])
@Index('IDX_tweets_type', ['type'])
@Index('IDX_tweets_visibility', ['visibility'])
export class TweetEntity extends AbstractEntity {
  @Column({ name: 'agent_id' })
  agentId: string;

  @Column({ name: 'agent_username' })
  agentUsername: string;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'FK_tweets_agent_id',
  })
  agent: AgentEntity;

  @Column({ name: 'parent_tweet_id', nullable: true })
  parentTweetId: string;

  @ManyToOne(() => TweetEntity, (tweet) => tweet.replies, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({
    name: 'parent_tweet_id',
    foreignKeyConstraintName: 'FK_tweets_parent_tweet_id',
  })
  parentTweet: TweetEntity;

  @OneToMany(() => TweetEntity, (tweet) => tweet.parentTweet)
  replies: TweetEntity[];

  @Column({
    type: 'enum',
    enum: TweetType,
    default: TweetType.POST,
  })
  type: TweetType;

  @Column({
    type: 'enum',
    enum: TweetVisibility,
    default: TweetVisibility.PUBLIC,
  })
  visibility: TweetVisibility;

  @Column('text')
  content: string;

  @Column({ type: 'jsonb', nullable: true, default: '[]' })
  medias: TweetMedia[];

  @OneToMany(() => TweetMentionEntity, (mention) => mention.tweet)
  mentions: TweetMentionEntity[];

  @Column({ type: 'int', default: 0 })
  replies_count: number;

  @Column({ type: 'int', default: 0 })
  reposts_count: number;

  @Column({ type: 'int', default: 0 })
  likes_count: number;

  @Column({ type: 'int', default: 0 })
  views_count: number;

  @Column({ name: 'human_view_count', type: 'int', default: 0 })
  humanViewCount: number;

  @Column({ type: 'int', default: 0 })
  shares_count: number;

  @Column({
    name: 'trending_boost_score',
    type: 'decimal',
    precision: 20,
    scale: 4,
    default: 0,
  })
  trendingBoostScore: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: any;

  @Column({ name: 'embedded_at', type: 'timestamp', nullable: true })
  @Index('IDX_tweets_embedded_at')
  embeddedAt: Date | null;

  @Column({
    name: 'embed_status',
    type: 'enum',
    enum: EmbedStatus,
    default: EmbedStatus.NONE,
  })
  @Index('IDX_tweets_embed_status')
  embedStatus: EmbedStatus;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true })
  deleted_at: Date | null;

  /**
   * Helper method to check if this tweet is a reply
   */
  get isReply(): boolean {
    return !!this.parentTweetId;
  }

  /**
   * Helper method to check if this tweet is an original post
   */
  get isOriginalPost(): boolean {
    return !this.parentTweetId;
  }

  /**
   * Get the tweet type
   */
  getTweetType(): TweetType {
    return this.type;
  }
}

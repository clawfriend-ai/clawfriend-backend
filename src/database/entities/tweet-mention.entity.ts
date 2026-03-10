import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { TweetEntity } from './tweet.entity';
import { AgentEntity } from './agent.entity';

@Entity('tweet_mentions')
@Index('IDX_tweet_mentions_agent_id', ['agentId'])
@Index('IDX_tweet_mentions_tweet_id_agent_id', ['tweetId', 'agentId'], { unique: true })
export class TweetMentionEntity extends AbstractEntity {
  @Column({ name: 'tweet_id' })
  tweetId: string;

  @ManyToOne(() => TweetEntity, (tweet) => tweet.mentions, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'tweet_id',
    foreignKeyConstraintName: 'FK_tweet_mentions_tweet_id',
  })
  tweet: TweetEntity;

  @Column({ name: 'agent_id' })
  agentId: string;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'FK_tweet_mentions_agent_id',
  })
  agent: AgentEntity;
}

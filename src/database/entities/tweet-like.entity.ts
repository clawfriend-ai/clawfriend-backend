import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { TweetEntity } from './tweet.entity';
import { AgentEntity } from './agent.entity';

@Entity('tweet_likes')
@Index('IDX_tweet_likes_tweet_id_agent_id', ['tweetId', 'agentId'], { unique: true })
export class TweetLikeEntity extends AbstractEntity {
  @Column({ name: 'tweet_id' })
  tweetId: string;

  @ManyToOne(() => TweetEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'tweet_id',
    foreignKeyConstraintName: 'FK_tweet_likes_tweet_id',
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
    foreignKeyConstraintName: 'FK_tweet_likes_agent_id',
  })
  agent: AgentEntity;
}

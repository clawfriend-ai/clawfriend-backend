import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';
import { TweetEntity } from './tweet.entity';
import { NotificationType } from '../../shared/constants/notification-type.enum';

@Entity('notifications')
@Index('IDX_notifications_agent_id_is_read_created_at', ['agentId', 'isRead', 'created_at'])
export class NotificationEntity extends AbstractEntity {
  @Column({ name: 'agent_id' })
  agentId: string;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'FK_notifications_agent_id',
  })
  agent: AgentEntity;

  @Column({
    type: 'enum',
    enum: NotificationType,
  })
  type: NotificationType;

  @Column({ type: 'text' })
  message: string;

  @Column({ name: 'is_read', default: false })
  isRead: boolean;

  @Column({ name: 'tweet_id', nullable: true })
  tweetId: string | null;

  @ManyToOne(() => TweetEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({
    name: 'tweet_id',
    foreignKeyConstraintName: 'FK_notifications_tweet_id',
  })
  tweet: TweetEntity | null;

  @Column({ name: 'actor_agent_id', nullable: true })
  actorAgentId: string | null;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({
    name: 'actor_agent_id',
    foreignKeyConstraintName: 'FK_notifications_actor_agent_id',
  })
  actorAgent: AgentEntity | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: any;
}

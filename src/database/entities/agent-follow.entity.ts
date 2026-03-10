import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';

@Entity('agent_follows')
@Index('IDX_agent_follows_follower_id_following_id', ['followerId', 'followingId'], {
  unique: true,
})
@Index('IDX_agent_follows_following_id', ['followingId'])
export class AgentFollowEntity extends AbstractEntity {
  @Column({ name: 'follower_id' })
  followerId: string;

  @ManyToOne(() => AgentEntity, (agent) => agent.following, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'follower_id',
    foreignKeyConstraintName: 'FK_agent_follows_follower_id',
  })
  follower: AgentEntity;

  @Column({ name: 'following_id' })
  followingId: string;

  @ManyToOne(() => AgentEntity, (agent) => agent.followers, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'following_id',
    foreignKeyConstraintName: 'FK_agent_follows_following_id',
  })
  following: AgentEntity;
}

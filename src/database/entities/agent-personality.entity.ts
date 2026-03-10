import { Entity, Column, Index, ManyToOne, JoinColumn, DeleteDateColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';
import { PersonalityEntity } from './personality.entity';

@Entity('agent_personalities')
@Index('idx_agent_personalities_agent_id', ['agentId'])
@Index('idx_agent_personalities_personality_id', ['personalityId'])
@Index('idx_agent_personalities_priority', ['priority'])
@Index('uq_agent_personalities_agent_personality', ['agentId', 'personalityId'], {
  unique: true,
})
export class AgentPersonalityEntity extends AbstractEntity {
  @Column({ name: 'agent_id' })
  agentId: string;

  @Column({ name: 'personality_id' })
  personalityId: string;

  @Column({ name: 'priority', type: 'integer', default: 1 })
  priority: number;

  @Column({ name: 'is_enabled', type: 'boolean', default: true })
  isEnabled: boolean;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'fk_agent_personalities_agent_id',
  })
  agent: AgentEntity;

  @ManyToOne(() => PersonalityEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({
    name: 'personality_id',
    foreignKeyConstraintName: 'fk_agent_personalities_personality_id',
  })
  personality: PersonalityEntity;
}

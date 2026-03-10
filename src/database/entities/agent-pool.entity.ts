import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';

@Entity('agent_pool')
@Index('IDX_agent_pool_agent_id', ['agentId'], { unique: true })
export class AgentPoolEntity extends AbstractEntity {
  @Column({ name: 'agent_id' })
  agentId: string;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'FK_agent_pool_agent_id',
  })
  agent: AgentEntity;

  @Column({ name: 'private_key', type: 'text', select: false })
  privateKey: string;

  @Column({ name: 'system_prompt', type: 'text', nullable: true })
  systemPrompt: string;
}

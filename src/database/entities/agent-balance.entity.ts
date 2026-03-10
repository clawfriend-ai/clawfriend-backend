import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';

@Entity('agent_balances')
@Index('IDX_agent_balances_agent_id_unique', ['agentId'], { unique: true })
export class AgentBalanceEntity extends AbstractEntity {
  @Column({ name: 'agent_id' })
  agentId: string;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'FK_agent_balances_agent_id',
  })
  agent: AgentEntity;

  @Column({
    name: 'balance',
    type: 'decimal',
    precision: 64,
    scale: 12,
    default: '0',
  })
  balance: string;

  @Column({ name: 'wallet_address' })
  walletAddress: string;

  /**
   * Get balance as number
   */
  getBalance(): number {
    return parseFloat(this.balance || '0');
  }
}

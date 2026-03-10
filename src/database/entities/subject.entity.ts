import { Entity, Column, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';

@Entity('subjects')
@Index('IDX_subjects_address', ['address'], { unique: true })
export class SubjectEntity extends AbstractEntity {
  @Column()
  address: string;

  @Column({
    name: 'volume_bnb',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  volumeBnb: string;

  @Column({ name: 'total_holder', type: 'int', default: 1 })
  totalHolder: number;

  @Column({ type: 'int', default: 0 })
  supply: number;

  @Column({
    name: 'last_trade_price',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  lastTradePrice: string;

  @Column({
    name: 'current_price',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  currentPrice: string;

  @Column({ name: 'latest_trade_hash', nullable: true })
  latestTradeHash: string | null;

  @Column({ name: 'latest_trade_at', type: 'timestamp', nullable: true })
  latestTradeAt: Date | null;
}

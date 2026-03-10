import { Entity, Column, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';

@Entity('traders')
@Index('IDX_traders_address', ['address'], { unique: true })
export class TraderEntity extends AbstractEntity {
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

  @Column({ name: 'total_trades', type: 'int', default: 0 })
  totalTrades: number;

  @Column({ name: 'total_invested_subjects', type: 'int', default: 1 })
  totalInvestedSubjects: number;

  @Column({ name: 'latest_trade_at', type: 'timestamp', nullable: true })
  latestTradeAt: Date | null;
}

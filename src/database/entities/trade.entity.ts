import { Entity, Column, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';

@Entity('trades')
@Index('IDX_trades_trade_hash', ['tradeHash'], { unique: true })
@Index('IDX_trades_transaction_hash', ['transactionHash'])
@Index('IDX_trades_trader', ['trader'])
@Index('IDX_trades_subject', ['subject'])
export class TradeEntity extends AbstractEntity {
  @Column({ name: 'trade_hash', unique: true })
  tradeHash: string;

  @Column({ name: 'transaction_hash' })
  transactionHash: string;

  @Column({ name: 'log_index', type: 'int' })
  logIndex: number;

  @Column({ name: 'block_number', type: 'bigint' })
  blockNumber: number;

  @Column({ name: 'block_timestamp', type: 'bigint' })
  blockTimestamp: number;

  @Column({ name: 'contract_address' })
  contractAddress: string;

  @Column()
  trader: string;

  @Column()
  subject: string;

  @Column({ name: 'is_buy', type: 'boolean' })
  isBuy: boolean;

  @Column({
    name: 'share_amount',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  shareAmount: string;

  @Column({
    name: 'bnb_amount',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  bnbAmount: string;

  @Column({
    name: 'protocol_bnb_amount',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  protocolBnbAmount: string;

  @Column({
    name: 'subject_bnb_amount',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  subjectBnbAmount: string;

  @Column({
    type: 'int',
    default: 0,
  })
  supply: number;

  @Column({
    name: 'trader_share_balance',
    type: 'int',
    default: 0,
  })
  traderShareBalance: number;
}

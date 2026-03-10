import { Entity, Column, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';

@Entity('share_holders')
@Index('IDX_share_holders_trader_subject', ['trader', 'subject'], { unique: true })
@Index('IDX_share_holders_subject', ['subject'])
export class ShareHolderEntity extends AbstractEntity {
  @Column()
  trader: string;

  @Column()
  subject: string;

  @Column({
    type: 'int',
    default: 0,
  })
  balance: number;
}

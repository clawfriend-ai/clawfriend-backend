import { Entity, Column } from 'typeorm';
import { AbstractEntity } from './abstract.entity';

/**
 * Relayer/signer settings (e.g. for ClawFriend launch). DevOps inserts rows; app picks one active by limit 1.
 */
@Entity('settings')
export class SettingEntity extends AbstractEntity {
  @Column({ type: 'varchar' })
  name: string;

  @Column({ name: 'chain_id', type: 'varchar' })
  chainId: string;

  @Column({ name: 'private_key', type: 'text', select: false })
  privateKey: string;

  @Column({ name: 'public_key', type: 'varchar' })
  publicKey: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;
}

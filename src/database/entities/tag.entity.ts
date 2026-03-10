import { Entity, Column, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';

@Entity('tags')
@Index('idx_tags_name', ['name'], { unique: true })
@Index('idx_tags_category', ['category'])
@Index('idx_tags_is_active', ['isActive'])
export class TagEntity extends AbstractEntity {
  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @Column({ type: 'varchar', length: 50 })
  category: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}

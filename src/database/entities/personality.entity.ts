import { Entity, Column, Index, OneToMany, DeleteDateColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentPersonalityEntity } from './agent-personality.entity';

@Entity('personalities')
@Index('idx_personalities_name', ['name'], { unique: true })
@Index('idx_personalities_slug', ['slug'], { unique: true })
@Index('idx_personalities_is_active', ['isActive'])
@Index('idx_personalities_priority', ['priority'])
export class PersonalityEntity extends AbstractEntity {
  @Column({ name: 'name', type: 'varchar', length: 100, unique: true })
  name: string;

  @Column({ name: 'slug', type: 'varchar', length: 100, unique: true })
  slug: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'priority', type: 'integer', default: 0 })
  priority: number;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @OneToMany(() => AgentPersonalityEntity, (agentPersonality) => agentPersonality.personality)
  agentPersonalities: AgentPersonalityEntity[];
}

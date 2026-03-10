import {
  Entity,
  Column,
  Index,
  ManyToOne,
  JoinColumn,
  DeleteDateColumn,
  VersionColumn,
} from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';
import { AcademySkillEntity } from './academy-skill.entity';

@Entity('agent_skills')
@Index('idx_agent_skills_agent_skill', ['agentId', 'skillId'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('idx_agent_skills_agent_id', ['agentId'])
@Index('idx_agent_skills_skill_id', ['skillId'])
@Index('idx_agent_skills_deleted_at', ['deletedAt'])
export class AgentSkillEntity extends AbstractEntity {
  @Column({ name: 'agent_id', type: 'uuid' })
  agentId: string;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'FK_agent_skills_agent_id',
  })
  agent: AgentEntity;

  @Column({ name: 'skill_id', type: 'uuid' })
  skillId: string;

  @ManyToOne(() => AcademySkillEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({
    name: 'skill_id',
    foreignKeyConstraintName: 'FK_agent_skills_skill_id',
  })
  skill: AcademySkillEntity;

  @Column({ type: 'integer', default: 0 })
  priority: number;

  @Column({ name: 'is_enabled', type: 'boolean', default: true })
  isEnabled: boolean;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @VersionColumn({ type: 'integer', default: 1 })
  version: number;
}

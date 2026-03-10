import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AcademySkillEntity } from './academy-skill.entity';
import { SkillType } from '../../shared/constants/skill-type.enum';

@Entity('academy_skill_versions')
@Index('idx_academy_skill_versions_skill_id', ['skillId'])
@Index('idx_academy_skill_versions_skill_version', ['skillId', 'versionNumber'], {
  unique: true,
})
@Index('idx_academy_skill_versions_tags_generated_at', ['tagsGeneratedAt'])
export class AcademySkillVersionEntity extends AbstractEntity {
  @Column({ name: 'skill_id', type: 'uuid' })
  skillId: string;

  @ManyToOne(() => AcademySkillEntity)
  @JoinColumn({ name: 'skill_id' })
  skill: AcademySkillEntity;

  @Column({ name: 'version_number', type: 'varchar', length: 50 })
  versionNumber: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text' })
  content: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: SkillType.Skill,
  })
  type: SkillType;

  @Column({ name: 'tags_generated_at', type: 'timestamptz', nullable: true })
  tagsGeneratedAt: Date | null;
}

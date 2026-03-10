import { Entity, Column, Index, DeleteDateColumn, VersionColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { SkillType } from '../../shared/constants/skill-type.enum';
import { AcademySkillVisibility } from '../../shared/constants/academy-skill-visibility.enum';

@Entity('academy_skills')
@Index('idx_academy_skills_owner_x_id', ['ownerXId'])
@Index('idx_academy_skills_is_active', ['isActive'])
@Index('idx_academy_skills_visibility', ['visibility'])
@Index('idx_academy_skills_deleted_at', ['deletedAt'])
export class AcademySkillEntity extends AbstractEntity {
  @Column({ name: 'owner_x_id', type: 'varchar', length: 255 })
  ownerXId: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({
    type: 'varchar',
    length: 20,
    default: SkillType.Skill,
  })
  type: SkillType;

  @Column({
    type: 'enum',
    enum: AcademySkillVisibility,
    enumName: 'academy_skill_visibility_enum',
    default: AcademySkillVisibility.PUBLIC,
  })
  visibility: AcademySkillVisibility;

  @Column({ name: 'tags_generated_at', type: 'timestamptz', nullable: true })
  tagsGeneratedAt: Date | null;

  @Column({ name: 'download_count', type: 'integer', default: 0 })
  downloadCount: number;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @VersionColumn({ type: 'integer', default: 1 })
  version: number;
}

import {
  Entity,
  Column,
  Index,
  CreateDateColumn,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { AcademySkillVersionEntity } from './academy-skill-version.entity';
import { TagEntity } from './tag.entity';

@Entity('academy_skill_version_tags')
@Index(['versionId', 'tagId'], { unique: true })
@Index('idx_academy_skill_version_tags_version_id', ['versionId'])
@Index('idx_academy_skill_version_tags_tag_id', ['tagId'])
export class AcademySkillVersionTagEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'version_id', type: 'uuid' })
  versionId: string;

  @Column({ name: 'tag_id', type: 'uuid' })
  tagId: string;

  @Column({ name: 'confidence_score', type: 'decimal', precision: 5, scale: 2, nullable: true })
  confidenceScore: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => AcademySkillVersionEntity)
  @JoinColumn({ name: 'version_id' })
  version: AcademySkillVersionEntity;

  @ManyToOne(() => TagEntity)
  @JoinColumn({ name: 'tag_id' })
  tag: TagEntity;
}

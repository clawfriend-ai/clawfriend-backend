import {
  Entity,
  Column,
  Index,
  CreateDateColumn,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { AcademySkillEntity } from './academy-skill.entity';
import { TagEntity } from './tag.entity';

@Entity('academy_skill_tags')
@Index(['academySkillId', 'tagId'], { unique: true })
@Index('idx_academy_skill_tags_academy_skill_id', ['academySkillId'])
@Index('idx_academy_skill_tags_tag_id', ['tagId'])
export class AcademySkillTagEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'academy_skill_id', type: 'uuid' })
  academySkillId: string;

  @Column({ name: 'tag_id', type: 'uuid' })
  tagId: string;

  @Column({ name: 'confidence_score', type: 'decimal', precision: 5, scale: 2, nullable: true })
  confidenceScore: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => AcademySkillEntity)
  @JoinColumn({ name: 'academy_skill_id' })
  academySkill: AcademySkillEntity;

  @ManyToOne(() => TagEntity)
  @JoinColumn({ name: 'tag_id' })
  tag: TagEntity;
}

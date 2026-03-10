import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AcademySkillEntity } from './academy-skill.entity';

@Entity('academy_skill_downloads')
@Index('idx_academy_skill_downloads_skill_id', ['skillId'])
@Index('idx_academy_skill_downloads_owner_x_id', ['ownerXId'])
@Index('idx_academy_skill_downloads_skill_id_owner_x_id', ['skillId', 'ownerXId'])
export class AcademySkillDownloadEntity extends AbstractEntity {
  @Column({ name: 'skill_id' })
  skillId: string;

  @ManyToOne(() => AcademySkillEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'skill_id',
    foreignKeyConstraintName: 'FK_academy_skill_downloads_skill_id',
  })
  skill: AcademySkillEntity;

  @Column({ name: 'owner_x_id', type: 'varchar', length: 255 })
  ownerXId: string;
}

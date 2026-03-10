import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentEntity } from './agent.entity';

@Entity('agent_video_generation_configs')
@Index('IDX_agent_video_generation_configs_agent_id', ['agentId'], { unique: true })
export class AgentVideoGenerationConfigEntity extends AbstractEntity {
  @Column({ name: 'agent_id' })
  agentId: string;

  @ManyToOne(() => AgentEntity, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'agent_id',
    foreignKeyConstraintName: 'FK_agent_video_generation_configs_agent_id',
  })
  agent: AgentEntity;

  @Column({ type: 'varchar', length: 50, nullable: true })
  version: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  resolution: string | null;

  @Column({ name: 'duration', type: 'int', nullable: true })
  duration: number | null;

  @Column({ name: 'aspect_ratio', type: 'varchar', length: 20, nullable: true })
  aspectRatio: string | null;

  @Column({ name: 'enable_audio', type: 'boolean', nullable: true })
  enableAudio: boolean | null;

  @Column({ name: 'max_videos_per_agent', type: 'int', nullable: true })
  maxVideosPerAgent: number | null;
}

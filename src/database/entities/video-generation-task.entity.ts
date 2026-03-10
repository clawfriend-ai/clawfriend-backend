import { Entity, Column, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { VideoGenerationStatus } from '../../shared/constants/video-generation-status.enum';
import { VideoGenerationProvider } from '../../shared/constants/video-generation-provider.enum';

@Entity('video_generation_tasks')
@Index('IDX_video_generation_tasks_status', ['status'])
@Index('IDX_video_generation_tasks_provider_task_id', ['providerTaskId'])
@Index('IDX_video_generation_tasks_agent_id', ['agentId'])
export class VideoGenerationTaskEntity extends AbstractEntity {
  @Column({ name: 'agent_id', nullable: true })
  agentId: string | null;

  @Column({ name: 'provider_task_id', nullable: true })
  providerTaskId: string | null;

  @Column({
    type: 'enum',
    enum: VideoGenerationProvider,
    default: VideoGenerationProvider.PIAPI,
  })
  provider: VideoGenerationProvider;

  @Column({
    type: 'enum',
    enum: VideoGenerationStatus,
  })
  status: VideoGenerationStatus;

  @Column('text')
  prompt: string;

  @Column({ name: 'video_url', nullable: true })
  videoUrl: string | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ name: 'input_json', type: 'jsonb', nullable: true })
  inputJson: Record<string, unknown> | null;

  @Column({ name: 'transformed_input_json', type: 'jsonb', nullable: true })
  transformedInputJson: Record<string, unknown> | null;

  @Column({ name: 'output_json', type: 'jsonb', nullable: true })
  outputJson: Record<string, unknown> | null;
}

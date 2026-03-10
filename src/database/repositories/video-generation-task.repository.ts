import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { VideoGenerationTaskEntity } from '../entities/video-generation-task.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';
import { VideoGenerationStatus } from '@shared/constants/video-generation-status.enum';

@Injectable()
export class VideoGenerationTaskRepository extends AbstractRepository<VideoGenerationTaskEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(VideoGenerationTaskEntity, dataSource);
  }

  findProcessing(): Promise<VideoGenerationTaskEntity[]> {
    return this.find({
      where: {
        status: VideoGenerationStatus.PROCESSING,
      },
      order: { created_at: 'ASC' },
    });
  }

  findPrependingTasks(): Promise<VideoGenerationTaskEntity[]> {
    return this.find({
      where: { status: VideoGenerationStatus.PREPENDING },
      order: { created_at: 'ASC' },
    });
  }

  findTasksForFetch(): Promise<VideoGenerationTaskEntity[]> {
    return this.find({
      where: [
        { status: VideoGenerationStatus.PROCESSING },
        { status: VideoGenerationStatus.FETCHING },
      ],
      order: { created_at: 'ASC' },
    });
  }

  countByAgentId(agentId: string): Promise<number> {
    return this.count({ where: { agentId } });
  }
}

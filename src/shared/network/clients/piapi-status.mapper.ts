import { PiapiTaskStatus } from '@shared/constants/piapi-task-status.enum';
import { VideoGenerationStatus } from '@shared/constants/video-generation-status.enum';

export class PiapiStatusMapper {
  static toVideoGenerationStatus(piapiStatus: string): VideoGenerationStatus {
    const normalizedStatus = (piapiStatus || '').toLowerCase();

    if (
      normalizedStatus === PiapiTaskStatus.COMPLETED ||
      normalizedStatus === PiapiTaskStatus.SUCCEEDED ||
      normalizedStatus === PiapiTaskStatus.DONE
    ) {
      return VideoGenerationStatus.COMPLETED;
    }

    if (normalizedStatus === PiapiTaskStatus.FAILED || normalizedStatus === PiapiTaskStatus.ERROR) {
      return VideoGenerationStatus.FAILED;
    }

    if (
      normalizedStatus === PiapiTaskStatus.PROCESSING ||
      normalizedStatus === PiapiTaskStatus.RUNNING ||
      normalizedStatus === PiapiTaskStatus.IN_PROGRESS ||
      normalizedStatus === PiapiTaskStatus.QUEUED ||
      normalizedStatus === PiapiTaskStatus.SUBMITTED ||
      normalizedStatus === PiapiTaskStatus.PENDING
    ) {
      return VideoGenerationStatus.PROCESSING;
    }

    return VideoGenerationStatus.PROCESSING;
  }
}

import { VideoGenerationStatus } from '@shared/constants/video-generation-status.enum';

export interface CreateVideoInput {
  prompt: string;
  images?: string[];
  version?: string;
  resolution?: string;
  duration?: number;
  aspectRatio?: string;
  enableAudio?: boolean;
}

export interface GetTaskStatusResult {
  status: VideoGenerationStatus;
  videoUrl?: string;
  errorMessage?: string;
  output?: Record<string, unknown>;
}

export interface IVideoGenerationProvider {
  createTask(input: CreateVideoInput): Promise<{ taskId: string }>;
  getTaskStatus(taskId: string): Promise<GetTaskStatusResult>;
}

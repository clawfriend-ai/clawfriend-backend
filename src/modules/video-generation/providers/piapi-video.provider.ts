import { Injectable } from '@nestjs/common';
import { PiapiClient } from '@shared/network/clients/piapi.client';
import type {
  IVideoGenerationProvider,
  CreateVideoInput,
  GetTaskStatusResult,
} from '../interfaces/video-generation-provider.interface';

@Injectable()
export class PiapiVideoProvider implements IVideoGenerationProvider {
  constructor(private readonly piapiClient: PiapiClient) {}

  async createTask(input: CreateVideoInput): Promise<{ taskId: string }> {
    return this.piapiClient.createVideoTask({
      prompt: input.prompt,
      images: input.images,
      version: input.version,
      resolution: input.resolution,
      duration: input.duration,
      aspectRatio: input.aspectRatio,
      enableAudio: input.enableAudio,
    });
  }

  async getTaskStatus(taskId: string): Promise<GetTaskStatusResult> {
    return this.piapiClient.getTask(taskId);
  }
}

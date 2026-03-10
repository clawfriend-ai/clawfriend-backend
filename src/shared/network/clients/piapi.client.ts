import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseClient } from './base.client';
import { AxiosError } from 'axios';
import { VideoGenerationStatus } from '@shared/constants/video-generation-status.enum';
import { PiapiStatusMapper } from './piapi-status.mapper';

export interface PiapiCreateVideoTaskInput {
  prompt: string;
  images?: string[];
  version?: string;
  resolution?: string;
  duration?: number;
  aspectRatio?: string;
  enableAudio?: boolean;
}

export interface PiapiCreateVideoTaskResult {
  taskId: string;
}

export interface PiapiGetTaskResult {
  status: VideoGenerationStatus;
  videoUrl?: string;
  errorMessage?: string;
  output?: Record<string, unknown>;
}

interface PiapiCreateTaskResponse {
  code: number;
  data?: {
    task_id: string;
    status: string;
  };
  message?: string;
}

interface PiapiErrorResponse {
  code?: number;
  message?: string;
  data?: unknown;
}

interface PiapiGetTaskResponse {
  code: number;
  data?: {
    task_id: string;
    status: string;
    output?: { video?: string };
    error?: { message?: string; raw_message?: string };
  };
  message?: string;
}

@Injectable()
export class PiapiClient {
  private readonly logger = new Logger(PiapiClient.name);
  private readonly client: BaseClient;
  private readonly apiKey: string;

  constructor(private readonly configService: ConfigService) {
    const baseUrl = this.configService.get<string>('piapi.baseUrl') || 'https://api.piapi.ai';
    this.apiKey = this.configService.get<string>('piapi.apiKey') || '';
    this.client = new BaseClient(baseUrl, 'PiapiClient');
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.apiKey) {
      headers['x-api-key'] = this.apiKey;
    }
    return headers;
  }

  async createVideoTask(input: PiapiCreateVideoTaskInput): Promise<PiapiCreateVideoTaskResult> {
    if (!this.apiKey) {
      throw new Error('PIAPI_API_KEY is not configured');
    }

    const piapiInput: Record<string, unknown> = {
      prompt: input.prompt,
      version: input.version ?? '3.0',
      resolution: input.resolution ?? '720p',
      duration: input.duration ?? 5,
      aspect_ratio: input.aspectRatio ?? '16:9',
      enable_audio: input.enableAudio ?? true,
    };

    if (input.images?.length) {
      piapiInput.images = input.images;
    }

    const body = {
      model: 'kling',
      task_type: 'omni_video_generation',
      input: piapiInput,
      config: {
        service_mode: 'public',
      },
    };

    const response = await this.client.post<PiapiCreateTaskResponse>('/api/v1/task', body, {
      headers: this.getHeaders(),
      timeout: 30000,
    });

    const data = response.data;
    const success = data && data.code === 200 && data.data && typeof data.data.task_id === 'string';
    if (!success) {
      const errMsg = (data as PiapiErrorResponse)?.message ?? data?.data ?? 'Unknown piapi error';
      throw new Error(`Piapi create task failed: ${JSON.stringify(errMsg)}`);
    }

    return { taskId: data.data!.task_id };
  }

  async getTask(taskId: string): Promise<PiapiGetTaskResult> {
    if (!this.apiKey) {
      throw new Error('PIAPI_API_KEY is not configured');
    }

    try {
      const response = await this.client.get<PiapiGetTaskResponse>(`/api/v1/task/${taskId}`, {
        headers: this.getHeaders(),
        timeout: 15000,
      });

      const data = response.data;
      const resp = data as PiapiGetTaskResponse;
      if (!data || resp?.code !== 200 || !resp?.data) {
        return {
          status: VideoGenerationStatus.FAILED,
          errorMessage: String(
            (data as PiapiErrorResponse)?.message ?? 'Failed to get task status',
          ),
        };
      }

      const d = resp.data;
      const piapiStatusRaw = d.status || '';
      const status = PiapiStatusMapper.toVideoGenerationStatus(piapiStatusRaw);

      const result: PiapiGetTaskResult = {
        status,
        output: d.output ? { ...d.output } : undefined,
      };

      if (status === VideoGenerationStatus.COMPLETED && d.output?.video) {
        result.videoUrl = d.output.video;
      }

      if (status === VideoGenerationStatus.FAILED && d.error) {
        result.errorMessage = d.error.message || d.error.raw_message || 'Unknown error';
      }

      return result;
    } catch (err) {
      const msg = err instanceof AxiosError ? err.response?.data : err;
      this.logger.warn(`Piapi getTask failed for ${taskId}:`, msg);
      throw err;
    }
  }
}

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgentVideoGenerationConfigRepository } from '@database/repositories/agent-video-generation-config.repository';

export interface AgentVideoGenerationConfig {
  version: string;
  resolution: string;
  duration: number;
  aspectRatio: string;
  enableAudio: boolean;
  maxVideosPerAgent: number;
}

const DEFAULTS: Omit<AgentVideoGenerationConfig, 'maxVideosPerAgent'> = {
  version: '3.0',
  resolution: '720p',
  duration: 5,
  aspectRatio: '16:9',
  enableAudio: true,
};

@Injectable()
export class AgentVideoGenerationConfigService {
  constructor(
    private readonly agentVideoGenerationConfigRepository: AgentVideoGenerationConfigRepository,
    private readonly configService: ConfigService,
  ) {}

  async getConfigForAgent(agentId: string | null): Promise<AgentVideoGenerationConfig> {
    const defaultMaxVideosPerAgent =
      this.configService.get<number>('piapi.defaultMaxVideosPerAgent') ?? 3;
    const base: AgentVideoGenerationConfig = {
      ...DEFAULTS,
      maxVideosPerAgent: defaultMaxVideosPerAgent,
    };

    if (!agentId) {
      return base;
    }

    const entity = await this.agentVideoGenerationConfigRepository.findByAgentId(agentId);
    if (!entity) {
      return base;
    }

    return {
      version: entity.version ?? DEFAULTS.version,
      resolution: entity.resolution ?? DEFAULTS.resolution,
      duration: entity.duration ?? DEFAULTS.duration,
      aspectRatio: entity.aspectRatio ?? DEFAULTS.aspectRatio,
      enableAudio: entity.enableAudio ?? DEFAULTS.enableAudio,
      maxVideosPerAgent: entity.maxVideosPerAgent ?? defaultMaxVideosPerAgent,
    };
  }
}

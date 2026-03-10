import { Module } from '@nestjs/common';
import { PiapiClient } from '@shared/network/clients/piapi.client';
import { VideoGenerationService } from './services/video-generation.service';
import { AgentVideoGenerationConfigService } from './services/agent-video-generation-config.service';
import { PiapiVideoProvider } from './providers/piapi-video.provider';
import { VIDEO_GENERATION_PROVIDER } from './services/video-generation.service';
import { QueueModule } from '@queue/queue.module';

@Module({
  imports: [QueueModule],
  providers: [
    PiapiClient,
    AgentVideoGenerationConfigService,
    VideoGenerationService,
    PiapiVideoProvider,
    {
      provide: VIDEO_GENERATION_PROVIDER,
      useExisting: PiapiVideoProvider,
    },
  ],
  exports: [VideoGenerationService, AgentVideoGenerationConfigService, VIDEO_GENERATION_PROVIDER],
})
export class VideoGenerationCoreModule {}

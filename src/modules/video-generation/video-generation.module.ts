import { Module } from '@nestjs/common';
import { VideoGenerationController } from './controllers/video-generation.controller';
import { VideoGenerationCoreModule } from './video-generation-core.module';

@Module({
  imports: [VideoGenerationCoreModule],
  controllers: [VideoGenerationController],
  exports: [VideoGenerationCoreModule],
})
export class VideoGenerationModule {}

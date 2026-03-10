import { Module } from '@nestjs/common';
import { UploadController } from './controllers/upload.controller';
import { UploadCoreModule } from './upload-core.module';

@Module({
  imports: [UploadCoreModule],
  controllers: [UploadController],
})
export class UploadModule {}

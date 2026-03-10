import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { appConfig } from '@config/app.config';
import { blockchainConfig } from '@config/blockchain.config';
import { DatabaseModule } from '@database/database.module';

@Module({
  imports: [ConfigModule.forFeature(appConfig), ConfigModule.forFeature(blockchainConfig)],
  providers: [],
  exports: [],
})
export class ScheduleModule {}

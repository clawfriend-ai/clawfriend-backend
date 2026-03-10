import { Module } from '@nestjs/common';
import { StatsController } from './controllers/stats.controller';
import { StatsService } from './services/stats.service';
import { DashboardService } from './services/dashboard.service';

@Module({
  controllers: [StatsController],
  providers: [StatsService, DashboardService],
  exports: [StatsService, DashboardService],
})
export class StatsModule {}

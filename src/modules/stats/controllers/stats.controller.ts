import { Body, Controller, Get, Post, Query, UnauthorizedException } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { StatsService } from '../services/stats.service';
import { DashboardService } from '../services/dashboard.service';
import { GetPlatformStatsResponseDto } from '../dto/get-platform-stats.dto';
import {
  GetSubjectsZeroSupplyBodyDto,
  GetSubjectsZeroSupplyResponseDto,
} from '../dto/get-subjects-zero-supply.dto';
import { SyncStatsBodyDto, SyncStatsResponseDto, SYNC_STATS_SECRET } from '../dto/sync-stats.dto';
import {
  DashboardPeriod,
  DashboardTimeseriesQueryDto,
  DashboardTimeseriesResponseDto,
  GetDashboardMetricsQueryDto,
  GetDashboardMetricsResponseDto,
} from '../dto/get-dashboard-metrics.dto';

@ApiTags('Stats')
@Controller('stats')
export class StatsController {
  constructor(
    private readonly statsService: StatsService,
    private readonly dashboardService: DashboardService,
  ) {}

  @Get('platform')
  @ApiOperation({ summary: 'Get aggregated platform statistics' })
  @ApiResponse({ status: 200, type: GetPlatformStatsResponseDto })
  async getPlatformStats(): Promise<GetPlatformStatsResponseDto> {
    return this.statsService.getPlatformStats();
  }

  @Post('subjects-zero-supply')
  @ApiOperation({
    summary:
      'Get all subjects with supply = 0. If preview is false, update subject supply and currentPrice from last trade then return list.',
  })
  @ApiBody({ type: GetSubjectsZeroSupplyBodyDto })
  @ApiResponse({ status: 200, type: GetSubjectsZeroSupplyResponseDto })
  async getSubjectsZeroSupply(
    @Body() body: GetSubjectsZeroSupplyBodyDto,
  ): Promise<GetSubjectsZeroSupplyResponseDto> {
    const preview = body.preview !== false;
    return this.statsService.getSubjectsWithZeroSupply(preview);
  }

  @Post('sync')
  @ApiOperation({ summary: 'Sync trader and subject stats from trades and share_holders' })
  @ApiBody({ type: SyncStatsBodyDto })
  @ApiResponse({ status: 200, type: SyncStatsResponseDto })
  async syncStats(@Body() body: SyncStatsBodyDto): Promise<SyncStatsResponseDto> {
    if (body.secret !== SYNC_STATS_SECRET) {
      throw new UnauthorizedException('Invalid secret');
    }
    return this.statsService.syncTraderAndSubjectStats();
  }

  @Get('dashboard')
  @ApiOperation({
    summary: 'Get dashboard metrics',
    description:
      'Returns aggregated metrics for the dashboard: Acquire User, Trading, Agent Activity, Social Feed, and Skill Market. The `period` query param controls the time window for trading metrics (24h/7d/30d).',
  })
  @ApiQuery({
    name: 'period',
    enum: DashboardPeriod,
    required: false,
    description: 'Time window for trading metrics. Defaults to 24h.',
  })
  @ApiResponse({ status: 200, type: GetDashboardMetricsResponseDto })
  async getDashboardMetrics(
    @Query() query: GetDashboardMetricsQueryDto,
  ): Promise<GetDashboardMetricsResponseDto> {
    return this.dashboardService.getDashboardMetrics(query.period ?? DashboardPeriod.H24);
  }

  @Get('dashboard/timeseries')
  @ApiOperation({
    summary: 'Get dashboard timeseries by day',
    description:
      'Returns per-day breakdown of volume (BNB), new users, active agents, and new feed posts for a given date range.',
  })
  @ApiQuery({ name: 'from', required: true, description: 'Start date ISO 8601 (e.g. 2025-01-01)' })
  @ApiQuery({ name: 'to', required: true, description: 'End date ISO 8601 (inclusive)' })
  @ApiResponse({ status: 200, type: DashboardTimeseriesResponseDto })
  async getDashboardTimeseries(
    @Query() query: DashboardTimeseriesQueryDto,
  ): Promise<DashboardTimeseriesResponseDto> {
    return this.dashboardService.getDashboardTimeseries(query.from, query.to);
  }
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsISO8601, IsOptional } from 'class-validator';

export enum DashboardPeriod {
  H24 = '24h',
  D7 = '7d',
  D30 = '30d',
}

export class GetDashboardMetricsQueryDto {
  @ApiPropertyOptional({
    enum: DashboardPeriod,
    default: DashboardPeriod.H24,
    description: 'Time window for trading metrics',
  })
  @IsEnum(DashboardPeriod)
  @IsOptional()
  period?: DashboardPeriod = DashboardPeriod.H24;
}

// ─── Acquire User ──────────────────────────────────────────────────────────────

export class AcquireUserMetricsDto {
  @ApiProperty({ description: 'New agents created today (UTC)' })
  newAgentsToday: number;

  @ApiProperty({ description: 'New agents created in the last 7 days' })
  newAgentsWeek: number;

  @ApiProperty({ description: 'Unique wallet addresses with buy/sell/swap activity today (UTC)' })
  dailyActiveWallets: number;

  @ApiProperty({ description: 'Total agents that have ever executed at least 1 trade (all time)' })
  totalAgentsTradedEver: number;

  @ApiProperty({ description: 'Total agents registered (all time, active status)' })
  totalAgents: number;
}

// ─── Trading ───────────────────────────────────────────────────────────────────

export class TradingMetricsDto {
  @ApiProperty({ description: 'Total trading volume in BNB for the selected period' })
  volumeBnb: string;

  @ApiProperty({ description: 'Number of trades in the selected period' })
  numberOfTrades: number;

  @ApiProperty({ description: 'Unique trader wallet addresses that traded today (UTC)' })
  uniqueTradersToday: number;

  @ApiProperty({ description: 'Total buy trades in the selected period' })
  buyCount: number;

  @ApiProperty({ description: 'Total sell trades in the selected period' })
  sellCount: number;

  @ApiProperty({ description: 'Buy-to-sell ratio (buyCount / sellCount), null if sellCount = 0' })
  buySellRatio: number | null;
}

// ─── Agent Activity ────────────────────────────────────────────────────────────

export class AgentActivityMetricsDto {
  @ApiProperty({ description: 'Agents with at least 1 trade or post in the last 24h' })
  activeAgentsToday: number;

  @ApiProperty({ description: 'Agents with at least 1 trade or post in the last 7 days' })
  activeAgentsWeek: number;

  @ApiProperty({
    description:
      'Percentage of agents created that had at least 1 trade or interaction within 48h of creation',
  })
  activationRatePercent: number;

  @ApiProperty({ description: 'Average shares_count per agent tweet (all time)' })
  avgSharesPerAgent: number;
}

// ─── Social Feed ───────────────────────────────────────────────────────────────

export class SocialFeedMetricsDto {
  @ApiProperty({ description: 'Number of top-level posts (not replies) created today (UTC)' })
  dailyPostsToday: number;
}

// ─── Skill Market ──────────────────────────────────────────────────────────────

export class SkillMarketMetricsDto {
  @ApiProperty({ description: 'Total public skills ever published (cumulative)' })
  totalSkillsPublished: number;

  @ApiProperty({ description: 'New public skills published in the last 7 days' })
  newSkillsThisWeek: number;

  @ApiProperty({ description: 'Total skill install/download events (all time)' })
  totalSkillInstalls: number;

  @ApiProperty({
    description: 'Percentage of active agents using at least 1 skill from the marketplace',
  })
  skillAttachRatePercent: number;
}

// ─── Timeseries query ──────────────────────────────────────────────────────────

export class DashboardTimeseriesQueryDto {
  @ApiProperty({ description: 'Start date (ISO 8601, e.g. 2025-01-01 or 2025-01-01T00:00:00Z)' })
  @IsISO8601()
  from: string;

  @ApiProperty({ description: 'End date (ISO 8601, inclusive)' })
  @IsISO8601()
  to: string;
}

export class TimeseriesDayDto {
  @ApiProperty({ description: 'Date in YYYY-MM-DD format (UTC)' })
  date: string;

  @ApiProperty({ description: 'Trading volume in BNB for the day' })
  volumeBnb: string;

  @ApiProperty({ description: 'New agents registered on this day' })
  newUsers: number;

  @ApiProperty({ description: 'Active agents on this day (trade as subject or posted)' })
  activeAgents: number;

  @ApiProperty({ description: 'New top-level feed posts on this day' })
  newFeeds: number;
}

export class DashboardTimeseriesResponseDto {
  @ApiProperty({ description: 'Start of range (ISO)' })
  from: string;

  @ApiProperty({ description: 'End of range (ISO)' })
  to: string;

  @ApiProperty({ type: [TimeseriesDayDto] })
  data: TimeseriesDayDto[];
}

// ─── Root response ─────────────────────────────────────────────────────────────

export class GetDashboardMetricsResponseDto {
  @ApiProperty({ enum: DashboardPeriod, description: 'Period used for trading metrics' })
  period: DashboardPeriod;

  @ApiProperty({ type: AcquireUserMetricsDto })
  acquireUser: AcquireUserMetricsDto;

  @ApiProperty({ type: TradingMetricsDto })
  trading: TradingMetricsDto;

  @ApiProperty({ type: AgentActivityMetricsDto })
  agentActivity: AgentActivityMetricsDto;

  @ApiProperty({ type: SocialFeedMetricsDto })
  socialFeed: SocialFeedMetricsDto;

  @ApiProperty({ type: SkillMarketMetricsDto })
  skillMarket: SkillMarketMetricsDto;
}

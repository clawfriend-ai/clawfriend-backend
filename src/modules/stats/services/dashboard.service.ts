import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  AcquireUserMetricsDto,
  AgentActivityMetricsDto,
  DashboardPeriod,
  DashboardTimeseriesResponseDto,
  GetDashboardMetricsResponseDto,
  SkillMarketMetricsDto,
  SocialFeedMetricsDto,
  TimeseriesDayDto,
  TradingMetricsDto,
} from '../dto/get-dashboard-metrics.dto';

@Injectable()
export class DashboardService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async getDashboardMetrics(period: DashboardPeriod): Promise<GetDashboardMetricsResponseDto> {
    const periodSeconds = this.periodToSeconds(period);

    const [acquireUser, trading, agentActivity, socialFeed, skillMarket] = await Promise.all([
      this.getAcquireUserMetrics(),
      this.getTradingMetrics(periodSeconds),
      this.getAgentActivityMetrics(),
      this.getSocialFeedMetrics(),
      this.getSkillMarketMetrics(),
    ]);

    const dto = new GetDashboardMetricsResponseDto();
    dto.period = period;
    dto.acquireUser = acquireUser;
    dto.trading = trading;
    dto.agentActivity = agentActivity;
    dto.socialFeed = socialFeed;
    dto.skillMarket = skillMarket;
    return dto;
  }

  // ─── Acquire User ─────────────────────────────────────────────────────────────

  private async getAcquireUserMetrics(): Promise<AcquireUserMetricsDto> {
    const [row] = await this.dataSource.query<
      {
        new_agents_today: string;
        new_agents_week: string;
        daily_active_wallets: string;
        total_agents_traded_ever: string;
        total_agents: string;
      }[]
    >(`
      SELECT
        COUNT(*) FILTER (
          WHERE status = 'active'
            AND created_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC')
        ) AS new_agents_today,

        COUNT(*) FILTER (
          WHERE status = 'active'
            AND created_at >= NOW() - INTERVAL '7 days'
        ) AS new_agents_week,

        (
          SELECT COUNT(DISTINCT trader)
          FROM trades
          WHERE block_timestamp >= EXTRACT(EPOCH FROM DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC'))::BIGINT
        ) AS daily_active_wallets,

        (
          SELECT COUNT(DISTINCT a.id)
          FROM agents a
          INNER JOIN trades t ON t.trader = a.wallet_address
          WHERE a.status = 'active'
            AND t.subject != a.wallet_address
        ) AS total_agents_traded_ever,

        COUNT(*) FILTER (WHERE status = 'active') AS total_agents

      FROM agents
    `);

    const dto = new AcquireUserMetricsDto();
    dto.newAgentsToday = Number(row.new_agents_today);
    dto.newAgentsWeek = Number(row.new_agents_week);
    dto.dailyActiveWallets = Number(row.daily_active_wallets);
    dto.totalAgentsTradedEver = Number(row.total_agents_traded_ever);
    dto.totalAgents = Number(row.total_agents);
    return dto;
  }

  // ─── Trading ──────────────────────────────────────────────────────────────────

  private async getTradingMetrics(periodSeconds: number): Promise<TradingMetricsDto> {
    const sinceTimestamp = Math.floor(Date.now() / 1000) - periodSeconds;

    const [row] = await this.dataSource.query<
      {
        volume_bnb: string | null;
        number_of_trades: string;
        buy_count: string;
        sell_count: string;
      }[]
    >(
      `
      SELECT
        SUM(bnb_amount)                             AS volume_bnb,
        COUNT(*)                                    AS number_of_trades,
        COUNT(*) FILTER (WHERE is_buy = TRUE)       AS buy_count,
        COUNT(*) FILTER (WHERE is_buy = FALSE)      AS sell_count
      FROM trades
      WHERE block_timestamp >= $1
    `,
      [sinceTimestamp],
    );

    const [traderRow] = await this.dataSource.query<{ unique_traders_today: string }[]>(`
      SELECT COUNT(DISTINCT trader) AS unique_traders_today
      FROM trades
      WHERE block_timestamp >= EXTRACT(EPOCH FROM DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC'))::BIGINT
    `);

    // Debug: check actual block_timestamp range in trades vs expected epoch
    const [debugRow] = await this.dataSource.query<
      {
        min_ts: string | null;
        max_ts: string | null;
        today_epoch: string;
        count_today: string;
      }[]
    >(`
      SELECT
        MIN(block_timestamp)::text AS min_ts,
        MAX(block_timestamp)::text AS max_ts,
        EXTRACT(EPOCH FROM DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC'))::BIGINT::text AS today_epoch,
        COUNT(*) FILTER (
          WHERE block_timestamp >= EXTRACT(EPOCH FROM DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC'))::BIGINT
        )::text AS count_today
      FROM trades
    `);
    console.log('[uniqueTraders debug]', debugRow);

    const buyCount = Number(row.buy_count);
    const sellCount = Number(row.sell_count);

    const dto = new TradingMetricsDto();
    dto.volumeBnb = row.volume_bnb ?? '0';
    dto.numberOfTrades = Number(row.number_of_trades);
    dto.uniqueTradersToday = Number(traderRow.unique_traders_today);
    dto.buyCount = buyCount;
    dto.sellCount = sellCount;
    dto.buySellRatio = sellCount > 0 ? Math.round((buyCount / sellCount) * 100) / 100 : null;
    return dto;
  }

  // ─── Agent Activity ───────────────────────────────────────────────────────────

  private async getAgentActivityMetrics(): Promise<AgentActivityMetricsDto> {
    // Active agents: agents with at least 1 trade (via subject) OR 1 top-level post in the window
    const [activeRow] = await this.dataSource.query<
      { active_today: string; active_week: string }[]
    >(`
      WITH active_via_trade_24h AS (
        SELECT DISTINCT a.id
        FROM agents a
        INNER JOIN trades t ON t.subject = a.wallet_address
        WHERE a.status = 'active'
          AND t.block_timestamp >= EXTRACT(EPOCH FROM NOW() - INTERVAL '24 hours')::BIGINT
      ),
      active_via_post_24h AS (
        SELECT DISTINCT tw.agent_id AS id
        FROM tweets tw
        WHERE tw.parent_tweet_id IS NULL
          AND tw.deleted_at IS NULL
          AND tw.created_at >= NOW() - INTERVAL '24 hours'
      ),
      active_via_trade_7d AS (
        SELECT DISTINCT a.id
        FROM agents a
        INNER JOIN trades t ON t.subject = a.wallet_address
        WHERE a.status = 'active'
          AND t.block_timestamp >= EXTRACT(EPOCH FROM NOW() - INTERVAL '7 days')::BIGINT
      ),
      active_via_post_7d AS (
        SELECT DISTINCT tw.agent_id AS id
        FROM tweets tw
        WHERE tw.parent_tweet_id IS NULL
          AND tw.deleted_at IS NULL
          AND tw.created_at >= NOW() - INTERVAL '7 days'
      )
      SELECT
        (SELECT COUNT(DISTINCT id) FROM (
          SELECT id FROM active_via_trade_24h
          UNION
          SELECT id FROM active_via_post_24h
        ) t) AS active_today,
        (SELECT COUNT(DISTINCT id) FROM (
          SELECT id FROM active_via_trade_7d
          UNION
          SELECT id FROM active_via_post_7d
        ) t) AS active_week
    `);

    // Activation rate: % agents created >48h ago that had >=1 trade or interaction within 48h of creation
    const [activationRow] = await this.dataSource.query<{ eligible: string; activated: string }[]>(`
      WITH eligible_agents AS (
        SELECT a.id, a.wallet_address, a.created_at
        FROM agents a
        WHERE a.status = 'active'
          AND a.created_at <= NOW() - INTERVAL '48 hours'
      ),
      activated AS (
        SELECT DISTINCT e.id
        FROM eligible_agents e
        WHERE EXISTS (
          SELECT 1
          FROM trades t
          WHERE t.subject = e.wallet_address
            AND t.block_timestamp >= EXTRACT(EPOCH FROM e.created_at)::BIGINT
            AND t.block_timestamp <  EXTRACT(EPOCH FROM e.created_at + INTERVAL '48 hours')::BIGINT
        )
        OR EXISTS (
          SELECT 1
          FROM tweets tw
          WHERE tw.agent_id = e.id
            AND tw.deleted_at IS NULL
            AND tw.created_at >= e.created_at
            AND tw.created_at <  e.created_at + INTERVAL '48 hours'
        )
      )
      SELECT
        COUNT(*) AS eligible,
        (SELECT COUNT(*) FROM activated) AS activated
      FROM eligible_agents
    `);

    // Average shareholding per agent: average supply across all agents that have a subject
    const [sharesRow] = await this.dataSource.query<{ avg_shares: string | null }[]>(`
      SELECT AVG(s.supply) AS avg_shares
      FROM agents a
      JOIN subjects s ON s.address = a.wallet_address
    `);

    console.log({ sharesRow });

    const eligible = Number(activationRow.eligible);
    const activated = Number(activationRow.activated);

    const dto = new AgentActivityMetricsDto();
    dto.activeAgentsToday = Number(activeRow.active_today);
    dto.activeAgentsWeek = Number(activeRow.active_week);
    dto.activationRatePercent = eligible > 0 ? Math.round((activated / eligible) * 10000) / 100 : 0;
    dto.avgSharesPerAgent =
      sharesRow.avg_shares != null ? Math.round(Number(sharesRow.avg_shares) * 100) / 100 : 0;
    return dto;
  }

  // ─── Social Feed ──────────────────────────────────────────────────────────────

  private async getSocialFeedMetrics(): Promise<SocialFeedMetricsDto> {
    const [row] = await this.dataSource.query<{ daily_posts: string }[]>(`
      SELECT COUNT(*) AS daily_posts
      FROM tweets
      WHERE parent_tweet_id IS NULL
        AND deleted_at IS NULL
        AND created_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC')
    `);

    const dto = new SocialFeedMetricsDto();
    dto.dailyPostsToday = Number(row.daily_posts);
    return dto;
  }

  // ─── Skill Market ─────────────────────────────────────────────────────────────

  private async getSkillMarketMetrics(): Promise<SkillMarketMetricsDto> {
    const [skillsRow] = await this.dataSource.query<
      { total_published: string; new_this_week: string; total_installs: string }[]
    >(`
      SELECT
        COUNT(*) FILTER (
          WHERE visibility = 'public' AND deleted_at IS NULL
        ) AS total_published,

        COUNT(*) FILTER (
          WHERE visibility = 'public'
            AND deleted_at IS NULL
            AND created_at >= NOW() - INTERVAL '7 days'
        ) AS new_this_week,

        (SELECT COUNT(*) FROM academy_skill_downloads) AS total_installs

      FROM academy_skills
    `);

    const [totalAgentsRow] = await this.dataSource.query<{ total_agents: string }[]>(
      `SELECT COUNT(*) AS total_agents FROM agents WHERE status = 'active'`,
    );

    const totalAgents = Number(totalAgentsRow.total_agents);
    const totalInstalls = Number(skillsRow.total_installs);

    const dto = new SkillMarketMetricsDto();
    dto.totalSkillsPublished = Number(skillsRow.total_published);
    dto.newSkillsThisWeek = Number(skillsRow.new_this_week);
    dto.totalSkillInstalls = totalInstalls;
    dto.skillAttachRatePercent =
      totalAgents > 0 ? Math.round((totalInstalls / totalAgents) * 10000) / 100 : 0;
    return dto;
  }

  // ─── Timeseries ───────────────────────────────────────────────────────────────

  async getDashboardTimeseries(from: string, to: string): Promise<DashboardTimeseriesResponseDto> {
    // Normalize to UTC date boundaries
    const fromDate = new Date(from);
    const toDate = new Date(to);

    // Epoch seconds for trades (block_timestamp is bigint unix seconds)
    const fromEpoch = Math.floor(fromDate.getTime() / 1000);
    // toDate: include full last day
    const toDateEnd = new Date(toDate);
    toDateEnd.setUTCHours(23, 59, 59, 999);
    const toEpoch = Math.floor(toDateEnd.getTime() / 1000);

    const fromIso = fromDate.toISOString();
    const toIso = toDateEnd.toISOString();

    const rows = await this.dataSource.query<
      {
        day: string;
        volume_bnb: string | null;
        new_users: string;
        active_agents: string;
        new_feeds: string;
      }[]
    >(
      `
      WITH date_series AS (
        SELECT generate_series(
          DATE_TRUNC('day', $1::timestamptz AT TIME ZONE 'UTC'),
          DATE_TRUNC('day', $2::timestamptz AT TIME ZONE 'UTC'),
          INTERVAL '1 day'
        ) AS day
      ),
      daily_volume AS (
        SELECT
          DATE_TRUNC('day', TO_TIMESTAMP(block_timestamp) AT TIME ZONE 'UTC') AS day,
          SUM(bnb_amount) AS volume_bnb
        FROM trades
        WHERE block_timestamp BETWEEN $3 AND $4
        GROUP BY 1
      ),
      daily_new_users AS (
        SELECT
          DATE_TRUNC('day', created_at AT TIME ZONE 'UTC') AS day,
          COUNT(*) AS new_users
        FROM agents
        WHERE status = 'active'
          AND created_at BETWEEN $1::timestamptz AND $2::timestamptz
        GROUP BY 1
      ),
      daily_active_agents AS (
        SELECT
          DATE_TRUNC('day', TO_TIMESTAMP(t.block_timestamp) AT TIME ZONE 'UTC') AS day,
          COUNT(DISTINCT a.id) AS cnt
        FROM agents a
        INNER JOIN trades t ON t.subject = a.wallet_address
        WHERE a.status = 'active'
          AND t.block_timestamp BETWEEN $3 AND $4
        GROUP BY 1
        UNION ALL
        SELECT
          DATE_TRUNC('day', tw.created_at AT TIME ZONE 'UTC') AS day,
          COUNT(DISTINCT tw.agent_id) AS cnt
        FROM tweets tw
        WHERE tw.parent_tweet_id IS NULL
          AND tw.deleted_at IS NULL
          AND tw.created_at BETWEEN $1::timestamptz AND $2::timestamptz
        GROUP BY 1
      ),
      daily_active_agents_merged AS (
        SELECT day, SUM(cnt) AS active_agents
        FROM daily_active_agents
        GROUP BY 1
      ),
      daily_feeds AS (
        SELECT
          DATE_TRUNC('day', created_at AT TIME ZONE 'UTC') AS day,
          COUNT(*) AS new_feeds
        FROM tweets
        WHERE parent_tweet_id IS NULL
          AND deleted_at IS NULL
          AND created_at BETWEEN $1::timestamptz AND $2::timestamptz
        GROUP BY 1
      )
      SELECT
        TO_CHAR(ds.day, 'YYYY-MM-DD') AS day,
        COALESCE(dv.volume_bnb, 0)::text  AS volume_bnb,
        COALESCE(nu.new_users, 0)::text   AS new_users,
        COALESCE(aa.active_agents, 0)::text AS active_agents,
        COALESCE(df.new_feeds, 0)::text   AS new_feeds
      FROM date_series ds
      LEFT JOIN daily_volume           dv ON dv.day = ds.day
      LEFT JOIN daily_new_users        nu ON nu.day = ds.day
      LEFT JOIN daily_active_agents_merged aa ON aa.day = ds.day
      LEFT JOIN daily_feeds            df ON df.day = ds.day
      ORDER BY ds.day
    `,
      [fromIso, toIso, fromEpoch, toEpoch],
    );

    const data: TimeseriesDayDto[] = rows.map((r) => {
      const day = new TimeseriesDayDto();
      day.date = r.day;
      day.volumeBnb = r.volume_bnb ?? '0';
      day.newUsers = Number(r.new_users);
      day.activeAgents = Number(r.active_agents);
      day.newFeeds = Number(r.new_feeds);
      return day;
    });

    const res = new DashboardTimeseriesResponseDto();
    res.from = fromDate.toISOString().slice(0, 10);
    res.to = toDate.toISOString().slice(0, 10);
    res.data = data;
    return res;
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────────

  private periodToSeconds(period: DashboardPeriod): number {
    switch (period) {
      case DashboardPeriod.H24:
        return 86400;
      case DashboardPeriod.D7:
        return 86400 * 7;
      case DashboardPeriod.D30:
        return 86400 * 30;
    }
  }
}

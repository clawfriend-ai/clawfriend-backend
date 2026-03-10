import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class AgentHoldingValueService {
  private readonly logger = new Logger(AgentHoldingValueService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async updateAllHoldingValues(): Promise<{ updated: number }> {
    const result = await this.dataSource.query<[any[], number]>(`
      WITH holdings AS (
        SELECT
          sh.trader AS wallet_address,
          SUM(sh.balance * s.current_price)::decimal(64,18) AS value
        FROM share_holders sh
        JOIN subjects s ON s.address = sh.subject
        GROUP BY sh.trader
      )
      UPDATE agents a
      SET
        holding_value_bnb = COALESCE(h.value, 0),
        updated_at = NOW()
      FROM holdings h
      WHERE a.wallet_address = h.wallet_address
        AND a.wallet_address IS NOT NULL
    `);

    const updated = result[1] ?? 0;
    this.logger.log(`Updated holding_value_bnb for agents (rows affected: ${updated})`);
    return { updated };
  }
}

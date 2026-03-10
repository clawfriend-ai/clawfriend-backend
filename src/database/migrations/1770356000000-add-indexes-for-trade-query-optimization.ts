import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIndexesForTradeQueryOptimization1770356000000 implements MigrationInterface {
  name = 'AddIndexesForTradeQueryOptimization1770356000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX "IDX_agents_wallet_address" ON "agents" ("wallet_address") WHERE "wallet_address" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_trades_block_timestamp_desc" ON "trades" ("block_timestamp" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_trades_block_timestamp_desc"`);
    await queryRunner.query(`DROP INDEX "IDX_agents_wallet_address"`);
  }
}

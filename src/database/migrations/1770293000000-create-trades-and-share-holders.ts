import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTradesAndShareHolders1770293000000 implements MigrationInterface {
  name = 'CreateTradesAndShareHolders1770293000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create trades table
    await queryRunner.query(`
      CREATE TABLE "trades" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "trade_hash" character varying NOT NULL,
        "transaction_hash" character varying NOT NULL,
        "log_index" integer NOT NULL,
        "block_number" bigint NOT NULL,
        "block_timestamp" bigint NOT NULL,
        "contract_address" character varying NOT NULL,
        "trader" character varying NOT NULL,
        "subject" character varying NOT NULL,
        "is_buy" boolean NOT NULL,
        "share_amount" numeric(64,18) NOT NULL DEFAULT '0',
        "eth_amount" numeric(64,18) NOT NULL DEFAULT '0',
        "protocol_eth_amount" bigint NOT NULL DEFAULT '0',
        "subject_eth_amount" bigint NOT NULL DEFAULT '0',
        "supply" integer NOT NULL DEFAULT 0,
        "trader_share_balance" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_trades_id" PRIMARY KEY ("id")
      )
    `);

    // Create indexes for trades table
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_trades_trade_hash" ON "trades" ("trade_hash")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_trades_transaction_hash" ON "trades" ("transaction_hash")`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_trades_trader" ON "trades" ("trader")`);
    await queryRunner.query(`CREATE INDEX "IDX_trades_subject" ON "trades" ("subject")`);
    await queryRunner.query(`CREATE INDEX "IDX_trades_block_number" ON "trades" ("block_number")`);

    // Create share_holders table
    await queryRunner.query(`
      CREATE TABLE "share_holders" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "trader" character varying NOT NULL,
        "subject" character varying NOT NULL,
        "balance" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_share_holders_id" PRIMARY KEY ("id")
      )
    `);

    // Create indexes for share_holders table
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_share_holders_trader_subject" ON "share_holders" ("trader", "subject")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_share_holders_subject" ON "share_holders" ("subject")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes for share_holders table
    await queryRunner.query(`DROP INDEX "public"."IDX_share_holders_subject"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_share_holders_trader_subject"`);

    // Drop share_holders table
    await queryRunner.query(`DROP TABLE "share_holders"`);

    // Drop indexes for trades table
    await queryRunner.query(`DROP INDEX "public"."IDX_trades_block_number"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_trades_subject"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_trades_trader"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_trades_transaction_hash"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_trades_trade_hash"`);

    // Drop trades table
    await queryRunner.query(`DROP TABLE "trades"`);
  }
}

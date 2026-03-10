import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUniqueIndexAgentBalancesAgentId1770216000000 implements MigrationInterface {
  name = 'AddUniqueIndexAgentBalancesAgentId1770216000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop the existing non-unique index first
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_agent_balances_agent_id"`);

    // Create unique index on agent_id
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_agent_balances_agent_id_unique" ON "agent_balances" ("agent_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop the unique index
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_agent_balances_agent_id_unique"`);

    // Recreate the non-unique index
    await queryRunner.query(
      `CREATE INDEX "IDX_agent_balances_agent_id" ON "agent_balances" ("agent_id")`,
    );
  }
}

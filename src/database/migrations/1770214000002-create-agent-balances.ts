import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAgentBalances1770214000002 implements MigrationInterface {
  name = 'CreateAgentBalances1770214000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "agent_balances" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "agent_id" uuid NOT NULL, "balance" numeric(64,12) NOT NULL DEFAULT '0', "wallet_address" character varying NOT NULL, CONSTRAINT "PK_agent_balances_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_agent_balances_agent_id" ON "agent_balances" ("agent_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "agent_balances" ADD CONSTRAINT "FK_agent_balances_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "agent_balances" DROP CONSTRAINT "FK_agent_balances_agent_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_agent_balances_agent_id"`);
    await queryRunner.query(`DROP TABLE "agent_balances"`);
  }
}

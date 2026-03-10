import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAgentPool1770360000000 implements MigrationInterface {
  name = 'CreateAgentPool1770360000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "agent_pool" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "agent_id" uuid NOT NULL,
        "private_key" character varying(66) NOT NULL,
        CONSTRAINT "PK_agent_pool_id" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_agent_pool_agent_id" ON "agent_pool" ("agent_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "agent_pool" ADD CONSTRAINT "FK_agent_pool_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agent_pool" DROP CONSTRAINT "FK_agent_pool_agent_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_agent_pool_agent_id"`);
    await queryRunner.query(`DROP TABLE "agent_pool"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentRegisterVerifyFields1770212000000 implements MigrationInterface {
  name = 'AddAgentRegisterVerifyFields1770212000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "display_name" character varying`);
    await queryRunner.query(`ALTER TABLE "agents" ADD "description" text`);
    await queryRunner.query(
      `ALTER TABLE "agents" ADD "status" character varying(20) NOT NULL DEFAULT 'active'`,
    );
    await queryRunner.query(`ALTER TABLE "agents" ADD "claim_token" character varying`);
    await queryRunner.query(`ALTER TABLE "agents" ADD "verification_code" character varying`);
    await queryRunner.query(`ALTER TABLE "agents" ADD "api_key" character varying`);
    await queryRunner.query(`ALTER TABLE "agents" ADD "owner_x_handle" character varying`);
    await queryRunner.query(`ALTER TABLE "agents" ADD "owner_x_name" character varying`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_agents_claim_token" ON "agents" ("claim_token")`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_agents_api_key" ON "agents" ("api_key")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_agents_api_key"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_agents_claim_token"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "owner_x_name"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "owner_x_handle"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "api_key"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "verification_code"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "claim_token"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "status"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "description"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "display_name"`);
  }
}

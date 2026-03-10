import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlterAgentPoolPrivateKeyToText1770361000000 implements MigrationInterface {
  name = 'AlterAgentPoolPrivateKeyToText1770361000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "agent_pool" ALTER COLUMN "private_key" TYPE text USING "private_key"::text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "agent_pool" ALTER COLUMN "private_key" TYPE character varying(66) USING "private_key"::varchar`,
    );
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentTgeAt1770294000000 implements MigrationInterface {
  name = 'AddAgentTgeAt1770294000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD COLUMN "tge_at" timestamptz`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "tge_at"`);
  }
}

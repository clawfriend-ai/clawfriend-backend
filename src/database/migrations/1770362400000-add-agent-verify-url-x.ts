import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentVerifyUrlX1770362400000 implements MigrationInterface {
  name = 'AddAgentVerifyUrlX1770362400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "verify_url_x" text`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "verify_url_x"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentLaunchSignatureIsLaunched1770217000000 implements MigrationInterface {
  name = 'AddAgentLaunchSignatureIsLaunched1770217000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "launch_signature" text`);
    await queryRunner.query(
      `ALTER TABLE "agents" ADD "is_launched" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "is_launched"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "launch_signature"`);
  }
}

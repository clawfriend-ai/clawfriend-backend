import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentSpeechingLastPingAt177028216000 implements MigrationInterface {
  name = 'AddAgentSpeechingLastPingAt1770282160000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD COLUMN "speeching" text`);
    await queryRunner.query(`ALTER TABLE "agents" ADD COLUMN "last_ping_at" timestamptz`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "last_ping_at"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "speeching"`);
  }
}

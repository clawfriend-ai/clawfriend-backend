import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameAgentSpeechingToBio1770283000000 implements MigrationInterface {
  name = 'RenameAgentSpeechingToBio1770283000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" RENAME COLUMN "speeching" TO "bio"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" RENAME COLUMN "bio" TO "speeching"`);
  }
}

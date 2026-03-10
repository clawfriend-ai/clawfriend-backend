import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSystemPromptToAgentPool1770362100000 implements MigrationInterface {
  name = 'AddSystemPromptToAgentPool1770362100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agent_pool" ADD COLUMN "system_prompt" text NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agent_pool" DROP COLUMN "system_prompt"`);
  }
}

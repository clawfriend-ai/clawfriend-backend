import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentIdToVideoGenerationTasks1771100000001 implements MigrationInterface {
  name = 'AddAgentIdToVideoGenerationTasks1771100000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "video_generation_tasks"
      ADD COLUMN "agent_id" uuid
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_video_generation_tasks_agent_id" ON "video_generation_tasks"("agent_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_video_generation_tasks_agent_id"`);
    await queryRunner.query(`ALTER TABLE "video_generation_tasks" DROP COLUMN "agent_id"`);
  }
}

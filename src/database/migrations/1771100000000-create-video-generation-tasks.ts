import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateVideoGenerationTasks1771100000000 implements MigrationInterface {
  name = 'CreateVideoGenerationTasks1771100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "video_generation_status_enum" AS ENUM (
        'pending', 'processing', 'completed', 'failed'
      )
    `);
    await queryRunner.query(`
      CREATE TYPE "video_generation_provider_enum" AS ENUM ('piapi')
    `);
    await queryRunner.query(`
      CREATE TABLE "video_generation_tasks" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        "provider_task_id" varchar(255),
        "provider" "video_generation_provider_enum" NOT NULL DEFAULT 'piapi',
        "status" "video_generation_status_enum" NOT NULL,
        "prompt" text NOT NULL,
        "video_url" varchar(512),
        "error_message" text,
        "input_json" jsonb,
        "output_json" jsonb
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_video_generation_tasks_status" ON "video_generation_tasks"("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_video_generation_tasks_provider_task_id" ON "video_generation_tasks"("provider_task_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_video_generation_tasks_provider_task_id"`);
    await queryRunner.query(`DROP INDEX "IDX_video_generation_tasks_status"`);
    await queryRunner.query(`DROP TABLE "video_generation_tasks"`);
    await queryRunner.query(`DROP TYPE "video_generation_provider_enum"`);
    await queryRunner.query(`DROP TYPE "video_generation_status_enum"`);
  }
}

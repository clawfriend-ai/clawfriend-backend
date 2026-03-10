import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTransformedInputJsonToVideoGenerationTasks1771100000004 implements MigrationInterface {
  name = 'AddTransformedInputJsonToVideoGenerationTasks1771100000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "video_generation_tasks"
      ADD COLUMN "transformed_input_json" jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "video_generation_tasks"
      DROP COLUMN "transformed_input_json"
    `);
  }
}

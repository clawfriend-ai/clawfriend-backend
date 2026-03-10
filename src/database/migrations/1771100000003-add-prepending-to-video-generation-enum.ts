import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPrependingToVideoGenerationEnum1771100000003 implements MigrationInterface {
  name = 'AddPrependingToVideoGenerationEnum1771100000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TYPE "video_generation_status_enum" ADD VALUE 'prepending'
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // PostgreSQL does not support removing enum values easily; down migration is a no-op
  }
}

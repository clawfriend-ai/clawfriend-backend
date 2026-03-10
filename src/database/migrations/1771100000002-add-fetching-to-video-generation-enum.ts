import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFetchingToVideoGenerationEnum1771100000002 implements MigrationInterface {
  name = 'AddFetchingToVideoGenerationEnum1771100000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TYPE "video_generation_status_enum" ADD VALUE 'fetching'
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // PostgreSQL does not support removing enum values easily; down migration is a no-op
  }
}

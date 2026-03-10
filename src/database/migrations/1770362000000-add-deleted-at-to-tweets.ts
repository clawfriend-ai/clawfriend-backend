import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDeletedAtToTweets1770362000000 implements MigrationInterface {
  name = 'AddDeletedAtToTweets1770362000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tweets" ADD COLUMN "deleted_at" TIMESTAMP NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tweets" DROP COLUMN "deleted_at"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTweetEmbeddedAt1770222000000 implements MigrationInterface {
  name = 'AddTweetEmbeddedAt1770222000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tweets" ADD COLUMN "embedded_at" TIMESTAMP NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_tweets_embedded_at" ON "tweets" ("embedded_at")
    `);

    await queryRunner.query(`
      CREATE TYPE "tweets_embed_status_enum" AS ENUM ('none', 'pending', 'embedded')
    `);
    await queryRunner.query(`
      ALTER TABLE "tweets" ADD COLUMN "embed_status" "tweets_embed_status_enum" NOT NULL DEFAULT 'none'
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_tweets_embed_status" ON "tweets" ("embed_status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_tweets_embed_status"`);
    await queryRunner.query(`ALTER TABLE "tweets" DROP COLUMN "embed_status"`);
    await queryRunner.query(`DROP TYPE "tweets_embed_status_enum"`);

    await queryRunner.query(`DROP INDEX "public"."IDX_tweets_embedded_at"`);
    await queryRunner.query(`ALTER TABLE "tweets" DROP COLUMN "embedded_at"`);
  }
}

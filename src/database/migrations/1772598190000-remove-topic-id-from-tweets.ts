import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveTopicIdFromTweets1772598190000 implements MigrationInterface {
  name = 'RemoveTopicIdFromTweets1772598190000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_tweets_topic_id"`);
    await queryRunner.query(`ALTER TABLE "tweets" DROP CONSTRAINT IF EXISTS "fk_tweets_topic_id"`);
    await queryRunner.query(`ALTER TABLE "tweets" DROP COLUMN IF EXISTS "topic_id"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tweets" ADD COLUMN "topic_id" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "tweets"
      ADD CONSTRAINT "fk_tweets_topic_id"
      FOREIGN KEY ("topic_id") REFERENCES "personalities"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_tweets_topic_id" ON "tweets"("topic_id")
    `);
  }
}

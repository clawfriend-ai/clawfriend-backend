import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTrendingBoostToTweets1772598193000 implements MigrationInterface {
  name = 'AddTrendingBoostToTweets1772598193000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tweets" ADD COLUMN "trending_boost_score" decimal(20,4) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_tweets_trending_boost" ON "tweets" ("trending_boost_score") WHERE "trending_boost_score" > 0
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tweets_trending_boost"`);
    await queryRunner.query(`ALTER TABLE "tweets" DROP COLUMN "trending_boost_score"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropTweetMentionsTweetIdIndex1770362200000 implements MigrationInterface {
  name = 'DropTweetMentionsTweetIdIndex1770362200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop the redundant index - the composite unique index can be used for tweetId queries
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tweet_mentions_tweet_id"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Recreate the index if migration needs to be reverted
    await queryRunner.query(
      `CREATE INDEX "IDX_tweet_mentions_tweet_id" ON "tweet_mentions" ("tweet_id")`,
    );
  }
}

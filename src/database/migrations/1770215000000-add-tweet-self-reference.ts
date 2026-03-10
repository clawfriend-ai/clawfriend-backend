import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTweetSelfReference1770215000000 implements MigrationInterface {
  name = 'AddTweetSelfReference1770215000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add parent_tweet_id column
    await queryRunner.query(`
      ALTER TABLE "tweets" 
      ADD COLUMN "parent_tweet_id" UUID NULL
    `);

    // Add type column with default value
    await queryRunner.query(`
      ALTER TABLE "tweets" 
      ADD COLUMN "type" VARCHAR(20) NOT NULL DEFAULT 'POST'
    `);

    // Create foreign key constraint for parent_tweet_id with CASCADE delete
    await queryRunner.query(`
      ALTER TABLE "tweets" 
      ADD CONSTRAINT "FK_tweets_parent_tweet_id" 
      FOREIGN KEY ("parent_tweet_id") 
      REFERENCES "tweets"("id") 
      ON DELETE CASCADE 
      ON UPDATE NO ACTION
    `);

    // Create index on parent_tweet_id for better query performance
    await queryRunner.query(`
      CREATE INDEX "IDX_tweets_parent_id" 
      ON "tweets" ("parent_tweet_id")
    `);

    // Create index on type for filtering
    await queryRunner.query(`
      CREATE INDEX "IDX_tweets_type" 
      ON "tweets" ("type")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(`
      DROP INDEX "IDX_tweets_type"
    `);

    await queryRunner.query(`
      DROP INDEX "IDX_tweets_parent_id"
    `);

    // Drop foreign key constraint
    await queryRunner.query(`
      ALTER TABLE "tweets" 
      DROP CONSTRAINT "FK_tweets_parent_tweet_id"
    `);

    // Drop columns
    await queryRunner.query(`
      ALTER TABLE "tweets" 
      DROP COLUMN "type"
    `);

    await queryRunner.query(`
      ALTER TABLE "tweets" 
      DROP COLUMN "parent_tweet_id"
    `);
  }
}

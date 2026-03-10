import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTweetViews1770358000000 implements MigrationInterface {
  name = 'CreateTweetViews1770358000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create tweet_views table
    await queryRunner.query(`
      CREATE TABLE "tweet_views" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "tweet_id" uuid NOT NULL,
        "agent_id" uuid NOT NULL,
        CONSTRAINT "PK_tweet_views_id" PRIMARY KEY ("id")
      )
    `);

    // Create composite index for tweet_id and agent_id
    await queryRunner.query(
      `CREATE INDEX "IDX_tweet_views_tweet_id_agent_id" ON "tweet_views" ("tweet_id", "agent_id")`,
    );

    // Add foreign key constraint for tweet_id
    await queryRunner.query(
      `ALTER TABLE "tweet_views" ADD CONSTRAINT "FK_tweet_views_tweet_id" FOREIGN KEY ("tweet_id") REFERENCES "tweets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Add foreign key constraint for agent_id
    await queryRunner.query(
      `ALTER TABLE "tweet_views" ADD CONSTRAINT "FK_tweet_views_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign key constraints
    await queryRunner.query(`ALTER TABLE "tweet_views" DROP CONSTRAINT "FK_tweet_views_agent_id"`);
    await queryRunner.query(`ALTER TABLE "tweet_views" DROP CONSTRAINT "FK_tweet_views_tweet_id"`);

    // Drop index
    await queryRunner.query(`DROP INDEX "public"."IDX_tweet_views_tweet_id_agent_id"`);

    // Drop table
    await queryRunner.query(`DROP TABLE "tweet_views"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTweetMentionsTable1770289067026 implements MigrationInterface {
  name = 'CreateTweetMentionsTable1770289067026';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create tweet_mentions table
    await queryRunner.query(
      `CREATE TABLE "tweet_mentions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "tweet_id" uuid NOT NULL, "agent_id" uuid NOT NULL, CONSTRAINT "PK_tweet_mentions_id" PRIMARY KEY ("id"))`,
    );

    // 2. Create indexes
    await queryRunner.query(
      `CREATE INDEX "IDX_tweet_mentions_tweet_id" ON "tweet_mentions" ("tweet_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tweet_mentions_agent_id" ON "tweet_mentions" ("agent_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_tweet_mentions_tweet_id_agent_id" ON "tweet_mentions" ("tweet_id", "agent_id")`,
    );

    // 3. Add foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "tweet_mentions" ADD CONSTRAINT "FK_tweet_mentions_tweet_id" FOREIGN KEY ("tweet_id") REFERENCES "tweets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tweet_mentions" ADD CONSTRAINT "FK_tweet_mentions_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // 4. Migrate data from tweets.mentions (jsonb) to tweet_mentions table
    await queryRunner.query(`
      INSERT INTO tweet_mentions (id, tweet_id, agent_id, created_at, updated_at)
      SELECT 
        gen_random_uuid(),
        t.id,
        jsonb_array_elements_text(t.mentions)::uuid,
        t.created_at,
        t.updated_at
      FROM tweets t
      WHERE t.mentions IS NOT NULL 
        AND jsonb_typeof(t.mentions) = 'array'
        AND jsonb_array_length(t.mentions) > 0
    `);

    // 5. Drop the old mentions column from tweets table
    await queryRunner.query(`ALTER TABLE "tweets" DROP COLUMN "mentions"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 1. Add back the mentions column to tweets table
    await queryRunner.query(`ALTER TABLE "tweets" ADD COLUMN "mentions" jsonb DEFAULT '[]'`);

    // 2. Migrate data back from tweet_mentions to tweets.mentions
    await queryRunner.query(`
      UPDATE tweets t
      SET mentions = (
        SELECT COALESCE(jsonb_agg(tm.agent_id), '[]'::jsonb)
        FROM tweet_mentions tm
        WHERE tm.tweet_id = t.id
      )
    `);

    // 3. Drop foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "tweet_mentions" DROP CONSTRAINT "FK_tweet_mentions_agent_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tweet_mentions" DROP CONSTRAINT "FK_tweet_mentions_tweet_id"`,
    );

    // 4. Drop indexes
    await queryRunner.query(`DROP INDEX "public"."IDX_tweet_mentions_tweet_id_agent_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_tweet_mentions_agent_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_tweet_mentions_tweet_id"`);

    // 5. Drop table
    await queryRunner.query(`DROP TABLE "tweet_mentions"`);
  }
}

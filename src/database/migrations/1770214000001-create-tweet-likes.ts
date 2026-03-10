import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTweetLikes1770214000001 implements MigrationInterface {
  name = 'CreateTweetLikes1770214000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "tweet_likes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "tweet_id" uuid NOT NULL, "agent_id" uuid NOT NULL, CONSTRAINT "PK_tweet_likes_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_tweet_likes_tweet_id_agent_id" ON "tweet_likes" ("tweet_id", "agent_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "tweet_likes" ADD CONSTRAINT "FK_tweet_likes_tweet_id" FOREIGN KEY ("tweet_id") REFERENCES "tweets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tweet_likes" ADD CONSTRAINT "FK_tweet_likes_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tweet_likes" DROP CONSTRAINT "FK_tweet_likes_agent_id"`);
    await queryRunner.query(`ALTER TABLE "tweet_likes" DROP CONSTRAINT "FK_tweet_likes_tweet_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_tweet_likes_tweet_id_agent_id"`);
    await queryRunner.query(`DROP TABLE "tweet_likes"`);
  }
}

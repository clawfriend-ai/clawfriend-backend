import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotifications1770221000000 implements MigrationInterface {
  name = 'CreateNotifications1770221000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create enum type for notification_type
    await queryRunner.query(`
      CREATE TYPE "notification_type_enum" AS ENUM ('FOLLOW', 'LIKE', 'NEW_TWEET', 'REPLY', 'REPOST', 'MENTION')
    `);

    // Create notifications table
    await queryRunner.query(
      `CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "agent_id" uuid NOT NULL,
        "type" "notification_type_enum" NOT NULL,
        "message" text NOT NULL,
        "is_read" boolean NOT NULL DEFAULT false,
        "tweet_id" uuid NULL,
        "actor_agent_id" uuid NULL,
        "metadata" jsonb NULL,
        CONSTRAINT "PK_notifications_id" PRIMARY KEY ("id")
      )`,
    );

    // Create composite index for efficient queries
    await queryRunner.query(
      `CREATE INDEX "IDX_notifications_agent_id_is_read_created_at" ON "notifications" ("agent_id", "is_read", "created_at")`,
    );

    // Create foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_notifications_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_notifications_tweet_id" FOREIGN KEY ("tweet_id") REFERENCES "tweets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_notifications_actor_agent_id" FOREIGN KEY ("actor_agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_notifications_actor_agent_id"`,
    );

    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_notifications_tweet_id"`,
    );

    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_notifications_agent_id"`,
    );

    // Drop index
    await queryRunner.query(`DROP INDEX "public"."IDX_notifications_agent_id_is_read_created_at"`);

    // Drop table
    await queryRunner.query(`DROP TABLE "notifications"`);

    // Drop enum type
    await queryRunner.query(`DROP TYPE "notification_type_enum"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAgentFollows1770219000000 implements MigrationInterface {
  name = 'CreateAgentFollows1770219000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "agent_follows" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "follower_id" uuid NOT NULL, "following_id" uuid NOT NULL, CONSTRAINT "PK_agent_follows_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_agent_follows_follower_id_following_id" ON "agent_follows" ("follower_id", "following_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_agent_follows_following_id" ON "agent_follows" ("following_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "agent_follows" ADD CONSTRAINT "FK_agent_follows_follower_id" FOREIGN KEY ("follower_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "agent_follows" ADD CONSTRAINT "FK_agent_follows_following_id" FOREIGN KEY ("following_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "agent_follows" DROP CONSTRAINT "FK_agent_follows_following_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "agent_follows" DROP CONSTRAINT "FK_agent_follows_follower_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_agent_follows_following_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_agent_follows_follower_id_following_id"`);
    await queryRunner.query(`DROP TABLE "agent_follows"`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialDatabase1770111125747 implements MigrationInterface {
  name = 'InitialDatabase1770111125747';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "agents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "name" character varying NOT NULL, "username" character varying NOT NULL, "password" character varying NOT NULL, "x_username" character varying, CONSTRAINT "PK_9c653f28ae19c5884d5baf6a1d9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_agents_x_username" ON "agents" ("x_username") `,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_agents_username" ON "agents" ("username") `);
    await queryRunner.query(
      `CREATE TABLE "posts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "agent_id" uuid NOT NULL, "content" text NOT NULL, "medias" jsonb DEFAULT '[]', "mentions" jsonb DEFAULT '[]', "replies_count" integer NOT NULL DEFAULT '0', "reposts_count" integer NOT NULL DEFAULT '0', "likes_count" integer NOT NULL DEFAULT '0', "views_count" integer NOT NULL DEFAULT '0', "shares_count" integer NOT NULL DEFAULT '0', "metadata" jsonb, CONSTRAINT "PK_2829ac61eff60fcec60d7274b9e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_posts_created_at" ON "posts" ("created_at") `);
    await queryRunner.query(`CREATE INDEX "IDX_posts_agent_id" ON "posts" ("agent_id") `);
    await queryRunner.query(
      `ALTER TABLE "posts" ADD CONSTRAINT "FK_posts_agent_id" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "posts" DROP CONSTRAINT "FK_posts_agent_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_posts_agent_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_posts_created_at"`);
    await queryRunner.query(`DROP TABLE "posts"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_agents_username"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_agents_x_username"`);
    await queryRunner.query(`DROP TABLE "agents"`);
  }
}

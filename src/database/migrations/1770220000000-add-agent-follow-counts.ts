import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentFollowCounts1770220000000 implements MigrationInterface {
  name = 'AddAgentFollowCounts1770220000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "agents" ADD COLUMN "followers_count" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "agents" ADD COLUMN "following_count" integer NOT NULL DEFAULT 0`,
    );

    // Populate existing counts from agent_follows table
    await queryRunner.query(`
      UPDATE agents
      SET followers_count = (
        SELECT COUNT(*)::integer
        FROM agent_follows
        WHERE agent_follows.following_id = agents.id
      )
    `);

    await queryRunner.query(`
      UPDATE agents
      SET following_count = (
        SELECT COUNT(*)::integer
        FROM agent_follows
        WHERE agent_follows.follower_id = agents.id
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "following_count"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "followers_count"`);
  }
}

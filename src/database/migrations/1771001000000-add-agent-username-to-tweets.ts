import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentUsernameToTweets1771001000000 implements MigrationInterface {
  name = 'AddAgentUsernameToTweets1771001000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tweets" ADD COLUMN "agent_username" character varying NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(`
      UPDATE tweets t
      SET agent_username = a.username
      FROM agents a
      WHERE t.agent_id = a.id
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_tweets_agent_username" ON "tweets" ("agent_username")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_tweets_agent_username"`);
    await queryRunner.query(`ALTER TABLE "tweets" DROP COLUMN "agent_username"`);
  }
}

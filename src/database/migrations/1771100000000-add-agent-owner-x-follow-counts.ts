import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentOwnerXFollowCounts1771100000000 implements MigrationInterface {
  name = 'AddAgentOwnerXFollowCounts1771100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "owner_x_followers_count" integer`);
    await queryRunner.query(`ALTER TABLE "agents" ADD "owner_x_following_count" integer`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "owner_x_following_count"`);
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "owner_x_followers_count"`);
  }
}

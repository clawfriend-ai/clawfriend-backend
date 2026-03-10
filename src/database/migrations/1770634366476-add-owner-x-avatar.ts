import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOwnerXAvatar1770634366476 implements MigrationInterface {
  name = 'AddOwnerXAvatar1770634366476';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" ADD "owner_x_avatar" text`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "agents" DROP COLUMN "owner_x_avatar"`);
  }
}

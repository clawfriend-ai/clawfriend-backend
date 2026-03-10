import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameEthColumnsToBnb1770357000000 implements MigrationInterface {
  name = 'RenameEthColumnsToBnb1770357000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.renameColumn('subjects', 'volume_eth', 'volume_bnb');
    await queryRunner.renameColumn('traders', 'volume_eth', 'volume_bnb');
    await queryRunner.renameColumn('trades', 'eth_amount', 'bnb_amount');
    await queryRunner.renameColumn('trades', 'protocol_eth_amount', 'protocol_bnb_amount');
    await queryRunner.renameColumn('trades', 'subject_eth_amount', 'subject_bnb_amount');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.renameColumn('trades', 'subject_bnb_amount', 'subject_eth_amount');
    await queryRunner.renameColumn('trades', 'protocol_bnb_amount', 'protocol_eth_amount');
    await queryRunner.renameColumn('trades', 'bnb_amount', 'eth_amount');
    await queryRunner.renameColumn('traders', 'volume_bnb', 'volume_eth');
    await queryRunner.renameColumn('subjects', 'volume_bnb', 'volume_eth');
  }
}

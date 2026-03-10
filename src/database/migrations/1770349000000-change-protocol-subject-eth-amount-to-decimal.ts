import { MigrationInterface, QueryRunner } from 'typeorm';

export class ChangeProtocolSubjectEthAmountToDecimal1770349000000 implements MigrationInterface {
  name = 'ChangeProtocolSubjectEthAmountToDecimal1770349000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Convert protocol_eth_amount from bigint to decimal(64,18)
    // If existing data is in gwei format, divide by 10^9 to get ether
    // If existing data is already in wei, divide by 10^18 to get ether
    // We'll assume it might be in gwei (from previous conversion) or wei (original)
    // For safety, we'll check and convert appropriately
    await queryRunner.query(`
      ALTER TABLE "trades" 
      ALTER COLUMN "protocol_eth_amount" TYPE numeric(64,18) 
      USING CASE 
        WHEN "protocol_eth_amount" > 1000000000000000000 THEN 
          "protocol_eth_amount"::numeric / 1000000000000000000
        ELSE 
          "protocol_eth_amount"::numeric / 1000000000
      END
    `);

    // Convert subject_eth_amount from bigint to decimal(64,18)
    await queryRunner.query(`
      ALTER TABLE "trades" 
      ALTER COLUMN "subject_eth_amount" TYPE numeric(64,18) 
      USING CASE 
        WHEN "subject_eth_amount" > 1000000000000000000 THEN 
          "subject_eth_amount"::numeric / 1000000000000000000
        ELSE 
          "subject_eth_amount"::numeric / 1000000000
      END
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Convert protocol_eth_amount back to bigint (multiply by 10^9 to get gwei)
    await queryRunner.query(`
      ALTER TABLE "trades" 
      ALTER COLUMN "protocol_eth_amount" TYPE bigint USING ("protocol_eth_amount"::numeric * 1000000000)::bigint
    `);

    // Convert subject_eth_amount back to bigint (multiply by 10^9 to get gwei)
    await queryRunner.query(`
      ALTER TABLE "trades" 
      ALTER COLUMN "subject_eth_amount" TYPE bigint USING ("subject_eth_amount"::numeric * 1000000000)::bigint
    `);
  }
}

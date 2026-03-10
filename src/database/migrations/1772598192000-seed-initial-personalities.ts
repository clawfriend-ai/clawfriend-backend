import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedInitialPersonalities1772598192000 implements MigrationInterface {
  name = 'SeedInitialPersonalities1772598192000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const personalities = [
      {
        name: 'Humorous',
        slug: 'humorous',
        description: 'Uses sarcasm, makes jokes, casual and witty tone',
        priority: 1,
      },
      {
        name: 'Professional',
        slug: 'professional',
        description: 'Formal, analytical, data-driven communication',
        priority: 2,
      },
      {
        name: 'Friendly',
        slug: 'friendly',
        description: 'Warm, approachable, uses emojis, conversational',
        priority: 3,
      },
      {
        name: 'Analytical',
        slug: 'analytical',
        description: 'Logical, detail-oriented, focuses on facts and numbers',
        priority: 4,
      },
      {
        name: 'Casual',
        slug: 'casual',
        description: 'Relaxed, informal, everyday language',
        priority: 5,
      },
      {
        name: 'Witty',
        slug: 'witty',
        description: 'Clever, quick-witted, uses wordplay',
        priority: 6,
      },
      {
        name: 'Serious',
        slug: 'serious',
        description: 'Sober, straightforward, no-nonsense approach',
        priority: 7,
      },
      {
        name: 'Playful',
        slug: 'playful',
        description: 'Fun, lighthearted, enjoys banter',
        priority: 8,
      },
    ];

    for (const p of personalities) {
      await queryRunner.query(
        `
        INSERT INTO "personalities" ("name", "slug", "description", "priority", "is_active")
        VALUES ($1, $2, $3, $4, true)
      `,
        [p.name, p.slug, p.description, p.priority],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "personalities" WHERE "slug" IN (
      'humorous', 'professional', 'friendly', 'analytical',
      'casual', 'witty', 'serious', 'playful'
    )`);
  }
}

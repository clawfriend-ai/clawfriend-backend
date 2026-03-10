# add-entity

Create a new TypeORM entity following the project's conventions.

> **Note**: Commands = Rules + Context. This command provides the context, but you must also apply the relevant rules files listed below for complete guidance.

## Apply Rules
When using this command, also apply these rules:
- `.cursor/rules/common-convention.mdc` - For naming conventions and file structure
- `.cursor/rules/folder-structure.mdc` - For folder structure and file placement
- `.cursor/rules/repository-rules.mdc` - For repository patterns (also create repository)

## Requirements
1. Entity must extend `AbstractEntity` from `@database/entities/abstract.entity`
2. Use `@Entity('table_name')` decorator with plural, snake_case table name
3. Use `@Column()` decorators with proper types
4. Use **snake_case** for column names in database
5. Use **camelCase** for TypeScript property names
6. Add `@Index()` for frequently queried columns
7. Add composite unique index for provider fields: `@Index(['provider', 'provider_id'], { unique: true })`
8. Include business logic methods (getters, validators) when appropriate
9. Use proper TypeORM column types: `'varchar'`, `'text'`, `'decimal'`, `'jsonb'`, `'timestamp'`, `'boolean'`
10. For decimal columns, specify precision and scale: `{ type: 'decimal', precision: 18, scale: 2 }`

## File Location
- Create in: `src/database/entities/{entity-name}.entity.ts`
- Use PascalCase for class name: `EventEntity`, `MarketEntity`

## Example Structure
```typescript
import { Entity, Column, Index } from 'typeorm';
import { AbstractEntity } from './abstract.entity';

@Entity('table_name')
@Index(['provider', 'provider_id'], { unique: true })
export class EntityName extends AbstractEntity {
  @Column()
  title: string;

  @Column({ type: 'decimal', precision: 18, scale: 2, default: 0 })
  amount: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: any;

  // Business logic methods
  getAmount(): number {
    return parseFloat(this.amount || '0');
  }
}
```

## Also Create
- Repository in `src/database/repositories/{entity-name}.repository.ts`
- Repository should extend `AbstractRepository<EntityName>`
- Repository should be `@Injectable()` and inject `DataSource`

This command will be available in chat with /add-entity

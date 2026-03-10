# upsert-handler

Create an upsert (insert or update) handler in a service following the project's conventions.

> **Note**: Commands = Rules + Context. This command provides the context, but you must also apply the relevant rules files listed below for complete guidance.

## Apply Rules
When using this command, also apply these rules:
- `.cursor/rules/common-convention.mdc` - For naming conventions and patterns
- `.cursor/rules/folder-structure.mdc` - For folder structure and file placement
- `.cursor/rules/service-rules.mdc` - For service structure, dependency injection, and error handling
- `.cursor/rules/repository-rules.mdc` - For repository query patterns and methods
- `.cursor/rules/error-rules.mdc` - For error handling and error factory usage

## Requirements
1. Create service method that handles both insert and update operations
2. Use repository's `findOne()` to check if entity exists
3. Use `save()` or `upsert()` for database operation
4. Handle optimistic locking using entity's `version` field
5. Use provider fields (`provider`, `provider_id`) for finding existing records
6. Update cache if entity is cached
7. Return the saved entity
8. Handle errors appropriately

## Pattern
- Check if entity exists by unique identifier (usually `provider` + `provider_id`)
- If exists: update fields and save
- If not exists: create new entity and save
- Use TypeORM's `save()` method which handles both insert and update

## Error Handling
- Throw errors using module's error factory if needed
- Handle database constraint violations
- Handle optimistic locking conflicts

## Cache Management
- Invalidate cache on update: `await this.cacheService.del(cacheKey)`
- Update cache after save if entity is frequently accessed

## Example Pattern
```typescript
async upsertEvent(providerData: ProviderEventData): Promise<EventEntity> {
  // Find existing event by provider fields
  const existing = await this.eventRepository.findOne({
    where: {
      provider: providerData.provider,
      provider_id: providerData.providerId,
    },
  });

  if (existing) {
    // Update existing entity
    existing.title = providerData.title;
    existing.description = providerData.description;
    existing.volume = providerData.volume;
    existing.liquidity = providerData.liquidity;
    // ... update other fields
    
    const updated = await this.eventRepository.save(existing);
    
    // Invalidate cache
    await this.cacheService.del(`event:${updated.id}`);
    
    return updated;
  } else {
    // Create new entity
    const newEvent = this.eventRepository.create({
      provider: providerData.provider,
      provider_id: providerData.providerId,
      title: providerData.title,
      description: providerData.description,
      // ... other fields
    });
    
    const saved = await this.eventRepository.save(newEvent);
    return saved;
  }
}
```

## Bulk Upsert
For bulk operations, use `save()` with array or `upsert()`:
```typescript
async upsertBulk(entities: EventEntity[]): Promise<EventEntity[]> {
  return await this.eventRepository.save(entities);
}
```

This command will be available in chat with /upsert-handler

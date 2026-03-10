# Commit Code Guide

This project uses [Conventional Commits](https://www.conventionalcommits.org/) specification to ensure consistent and meaningful commit messages. All commits are automatically validated using `commitlint` and `husky`.

## Commit Message Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Structure

- **Type** (required): The type of change being made
- **Scope** (optional): The area of the codebase affected
- **Subject** (required): A brief description of the change (max 100 characters)
- **Body** (optional): A detailed explanation of the change
- **Footer** (optional): Breaking changes or issue references

## Commit Types

| Type | Description | Example |
|------|-------------|---------|
| `feat` | A new feature | `feat(events): add event sync functionality` |
| `fix` | A bug fix | `fix(markets): resolve price calculation bug` |
| `docs` | Documentation only changes | `docs(readme): update installation instructions` |
| `style` | Code style changes (formatting, missing semicolons, etc.) | `style(events): format code with prettier` |
| `refactor` | Code refactoring without bug fixes or new features | `refactor(repositories): extract common query logic` |
| `perf` | Performance improvements | `perf(cache): optimize Redis cache queries` |
| `test` | Adding or updating tests | `test(events): add unit tests for events service` |
| `build` | Changes to build system or dependencies | `build(deps): update nestjs to v11` |
| `ci` | CI/CD configuration changes | `ci(github): add workflow for automated testing` |
| `chore` | Other changes (config files, tooling, etc.) | `chore(husky): update to v9` |
| `revert` | Reverts a previous commit | `revert: revert "feat(events): add sync"` |

## Scope

The scope should indicate the area of the codebase affected. Common scopes in this project:

- `events` - Events module
- `markets` - Markets module
- `positions` - Positions module
- `database` - Database layer
- `providers` - External provider adapters
- `cache` - Caching layer
- `messaging` - RabbitMQ/Kafka messaging
- `config` - Configuration files
- `deps` or `dependencies` - Dependency updates
- `ci` - CI/CD configuration
- `docs` - Documentation

## Examples

### Simple Commit (Type + Subject)

```bash
feat(events): add event search functionality
```

```bash
fix(markets): resolve null price handling
```

### Commit with Scope

```bash
refactor(database): extract common query builder logic
```

```bash
perf(cache): implement Redis pipeline for bulk operations
```

### Commit with Body

```bash
feat(events): add WebSocket support for real-time updates

Implement WebSocket gateway to broadcast event updates
to connected clients. Uses Redis adapter for scaling
across multiple instances.
```

### Commit with Breaking Changes

```bash
feat(api): change event response structure

BREAKING CHANGE: Event response DTO now includes
metadata field. Clients need to update their
response handling.
```

### Commit with Issue Reference

```bash
fix(markets): handle edge case in price calculation

Fixes #123
```

## Rules

### ✅ Do's

- Use lowercase for type and scope
- Use imperative mood in subject ("add" not "added" or "adds")
- Keep subject under 100 characters
- Start subject with lowercase (unless it's a proper noun)
- Don't end subject with a period
- Use body to explain **what** and **why**, not **how**
- Reference issues in footer when applicable

### ❌ Don'ts

- Don't use sentence case, start case, or Pascal case in subject
- Don't write subjects longer than 100 characters
- Don't end subject with a period
- Don't use past tense ("fixed bug" → "fix bug")
- Don't skip the type

## Common Patterns

### Feature Development

```bash
feat(events): add event filtering by status
feat(events): implement event pagination
feat(events): add event search endpoint
```

### Bug Fixes

```bash
fix(markets): resolve division by zero in price calculation
fix(cache): handle Redis connection errors gracefully
fix(database): correct migration timestamp ordering
```

### Refactoring

```bash
refactor(repositories): extract query builder utility
refactor(services): consolidate cache invalidation logic
refactor(modules): standardize module structure
```

### Documentation

```bash
docs(readme): update project structure
docs(api): add API endpoint documentation
docs(commit): add commit message guide
```

### Configuration & Tooling

```bash
chore(deps): update dependencies to latest versions
chore(husky): configure commitlint
chore(eslint): update linting rules
```

## Multi-line Commits

For complex changes, use multi-line format:

```bash
feat(events): add event sync scheduler

- Implement cron job to sync events every 5 minutes
- Add error handling and retry logic
- Include metrics for sync operations
- Update documentation with scheduler setup

Closes #45
```

## Workflow

1. **Stage your changes**
   ```bash
   git add .
   ```

2. **Commit with proper format**
   ```bash
   git commit -m "feat(events): add event sync functionality"
   ```

3. **If commitlint fails**, it will show you what's wrong. Fix and try again.

4. **Pre-commit hooks** will automatically:
   - Run ESLint and Prettier on staged files
   - Run TypeScript type checking
   - Validate commit message format

## Troubleshooting

### Commit Message Rejected

If your commit message is rejected, check:

1. **Type is lowercase**: `feat` not `Feat` or `FEAT`
2. **Subject is not too long**: Keep under 100 characters
3. **Subject doesn't end with period**: Remove trailing `.`
4. **Type is valid**: Use one of the allowed types listed above

### Bypassing Hooks (Not Recommended)

If you absolutely need to bypass hooks (emergency fixes only):

```bash
git commit --no-verify -m "your message"
```

⚠️ **Warning**: Only use `--no-verify` in emergencies. It bypasses all quality checks.

## Resources

- [Conventional Commits Specification](https://www.conventionalcommits.org/)
- [Commitlint Documentation](https://commitlint.js.org/)
- [Angular Commit Message Guidelines](https://github.com/angular/angular/blob/main/CONTRIBUTING.md#commit)

## Quick Reference

```
feat(scope): add new feature
fix(scope): fix bug
docs(scope): update documentation
style(scope): format code
refactor(scope): refactor code
perf(scope): improve performance
test(scope): add tests
build(scope): update build system
ci(scope): update CI config
chore(scope): other changes
revert: revert previous commit
```

